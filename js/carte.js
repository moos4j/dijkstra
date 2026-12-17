// =====================================================================
//  carte.js — Dijkstra sur une vraie carte (Leaflet)
// =====================================================================

const MAPS = {
  pau: {
    unit: "m", radius: 11, start: 0, end: 8,   // Gare -> Stade : BFS et Dijkstra diffèrent
    hint: "Réseau <b>simplifié</b> de quelques lieux de Pau reliés par des tronçons. Poids = distance à vol d'oiseau en <b>mètres</b> (positions approximatives).",
    nodes: [
      { name: "Gare SNCF", lat: 43.2920, lng: -0.3738 },
      { name: "Château de Pau", lat: 43.2952, lng: -0.3737 },
      { name: "Place Clemenceau", lat: 43.2958, lng: -0.3703 },
      { name: "Boulevard des Pyrénées", lat: 43.2943, lng: -0.3680 },
      { name: "Palais Beaumont", lat: 43.2930, lng: -0.3635 },
      { name: "Halles de Pau", lat: 43.2972, lng: -0.3712 },
      { name: "Place de Verdun", lat: 43.2993, lng: -0.3668 },
      { name: "Université (UPPA)", lat: 43.3150, lng: -0.3640 },
      { name: "Stade du Hameau", lat: 43.3197, lng: -0.3590 },
      { name: "Zénith de Pau", lat: 43.3190, lng: -0.3515 },
      { name: "Hôpital", lat: 43.3140, lng: -0.3790 },
      { name: "Lycée Saint-John Perse", lat: 43.3190, lng: -0.3635 }
    ],
    edges: [[0, 1], [0, 3], [1, 2], [1, 3], [2, 3], [2, 5], [2, 6], [3, 4], [4, 6], [5, 6],
            [5, 10], [6, 7], [7, 8], [7, 9], [8, 9], [7, 10], [4, 9], [11, 7], [11, 8]]
  },
  france: {
    unit: "km", radius: 9, start: 16, end: 9,
    hint: "Grandes villes de France reliées par les <b>grands axes routiers</b> (réseau simplifié). Poids = distance à vol d'oiseau en <b>kilomètres</b>. Les mêmes données sont dans le script Python.",
    nodes: [
      { name: "Paris", lat: 48.8566, lng: 2.3522 },          // 0
      { name: "Marseille", lat: 43.2965, lng: 5.3698 },      // 1
      { name: "Lyon", lat: 45.7640, lng: 4.8357 },           // 2
      { name: "Toulouse", lat: 43.6047, lng: 1.4442 },       // 3
      { name: "Nice", lat: 43.7102, lng: 7.2620 },           // 4
      { name: "Nantes", lat: 47.2184, lng: -1.5536 },        // 5
      { name: "Montpellier", lat: 43.6108, lng: 3.8767 },    // 6
      { name: "Strasbourg", lat: 48.5734, lng: 7.7521 },     // 7
      { name: "Bordeaux", lat: 44.8378, lng: -0.5792 },      // 8
      { name: "Lille", lat: 50.6292, lng: 3.0573 },          // 9
      { name: "Rennes", lat: 48.1173, lng: -1.6778 },        // 10
      { name: "Reims", lat: 49.2583, lng: 4.0317 },          // 11
      { name: "Dijon", lat: 47.3220, lng: 5.0415 },          // 12
      { name: "Clermont-Ferrand", lat: 45.7772, lng: 3.0870 }, // 13
      { name: "Limoges", lat: 45.8336, lng: 1.2611 },        // 14
      { name: "Tours", lat: 47.3941, lng: 0.6848 },          // 15
      { name: "Pau", lat: 43.2951, lng: -0.3708 },           // 16
      { name: "Bayonne", lat: 43.4929, lng: -1.4748 },       // 17
      { name: "Brest", lat: 48.3904, lng: -4.4861 },         // 18
      { name: "Le Havre", lat: 49.4944, lng: 0.1079 },       // 19
      { name: "Grenoble", lat: 45.1885, lng: 5.7245 },       // 20
      { name: "Metz", lat: 49.1193, lng: 6.1757 },           // 21
      { name: "Orléans", lat: 47.9029, lng: 1.9093 },        // 22
      { name: "Perpignan", lat: 42.6887, lng: 2.8948 }       // 23
    ],
    edges: [
      [0, 9], [0, 11], [0, 19], [0, 10], [0, 22], [0, 12],
      [9, 11], [11, 21], [21, 7], [11, 12], [12, 7], [12, 2],
      [2, 20], [2, 13], [2, 1], [20, 1], [20, 4], [1, 4], [1, 6],
      [6, 23], [6, 3], [23, 3], [6, 13],
      [3, 8], [3, 16], [3, 14], [3, 13],
      [8, 16], [8, 17], [17, 16], [8, 14], [8, 5], [8, 15],
      [14, 13], [14, 15], [14, 22], [22, 13], [22, 15],
      [15, 5], [5, 10], [10, 18], [10, 15], [0, 15]
    ]
  }
};

/** Distance « à vol d'oiseau » entre deux points GPS (formule de haversine), en mètres. */
function haversine(a, b) {
  const R = 6371000, rad = x => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const carte = { key: "pau", G: null, map: null, layer: null, markers: [], lines: [], addMode: false };

function mapWeight(a, b, unit) {
  const d = haversine(a, b);
  return unit === "km" ? Math.round(d / 1000) : Math.round(d);
}

const mapRunner = new Runner({ prefix: "map", getGraph: () => carte.G, paint: paintMap });

function initMap() {
  if (typeof L === "undefined") { $("nomap").style.display = "block"; return; }
  carte.map = L.map("map").setView([46.6, 2.5], 6);
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 19, attribution: "Tiles &copy; Esri — Source: Esri, HERE, Garmin, OpenStreetMap contributors"
  }).addTo(carte.map);
  carte.layer = L.layerGroup().addTo(carte.map);
  carte.map.on("click", e => { if (carte.addMode) addPoint(e.latlng); });
}

function loadMap(key) {
  const M = MAPS[key];
  carte.key = key;
  carte.G = {
    unit: M.unit, directed: false,
    nodes: M.nodes.map(n => ({ ...n })),
    edges: M.edges.map(([a, b]) => ({ a, b, w: mapWeight(M.nodes[a], M.nodes[b], M.unit) }))
  };
  document.querySelectorAll("#map-tabs button").forEach(b => b.classList.toggle("active", b.dataset.map === key));
  $("map-hint").innerHTML = M.hint;
  mapRunner.start = M.start; mapRunner.end = M.end;
  drawMapGraph();
  if (carte.map) carte.map.fitBounds(carte.G.nodes.map(n => [n.lat, n.lng]), { padding: [30, 30] });
  mapRunner.graphChanged();
}

/** Nouveau point relié à ses 3 voisins les plus proches. */
function addPoint(latlng) {
  const G = carte.G, id = G.nodes.length;
  G.nodes.push({ name: "Point " + (id - MAPS[carte.key].nodes.length + 1), lat: latlng.lat, lng: latlng.lng });
  G.nodes.slice(0, id).map((n, i) => ({ i, d: haversine(n, G.nodes[id]) }))
    .sort((x, y) => x.d - y.d).slice(0, 3)
    .forEach(x => G.edges.push({ a: id, b: x.i, w: mapWeight(G.nodes[id], G.nodes[x.i], G.unit) }));
  drawMapGraph();
  mapRunner.graphChanged();
}

function drawMapGraph() {
  if (!carte.map) return;
  const G = carte.G;
  carte.layer.clearLayers(); carte.markers = []; carte.lines = [];
  G.edges.forEach(e => {
    const l = L.polyline([[G.nodes[e.a].lat, G.nodes[e.a].lng], [G.nodes[e.b].lat, G.nodes[e.b].lng]],
      { color: "#868e96", weight: 2, opacity: .8 }).addTo(carte.layer);
    l.bindTooltip(String(e.w), { permanent: true, direction: "center", className: "w-label", opacity: .85 });
    carte.lines.push({ e, l });
  });
  G.nodes.forEach((nd, i) => {
    const m = L.circleMarker([nd.lat, nd.lng], { radius: MAPS[carte.key].radius, color: "#333", weight: 2, fillColor: "#adb5bd", fillOpacity: 1 }).addTo(carte.layer);
    m.bindTooltip(nd.name, { direction: "top", offset: [0, -8] });
    m.on("click", ev => { L.DomEvent.stopPropagation(ev); if (!carte.addMode) mapRunner.pick(i); });
    carte.markers.push(m);
  });
}

function paintMap(S) {
  if (!carte.map) return;
  const key = (a, b) => (a < b ? a + "-" + b : b + "-" + a);
  const onPath = new Set(S.path.slice(1).map((v, k) => key(S.path[k], v)));
  const onBfs = new Set(S.bfs.slice(1).map((v, k) => key(S.bfs[k], v)));
  carte.lines.forEach(({ e, l }) => {
    const k = key(e.a, e.b);
    const isRel = S.st && S.st.relaxed.some(([x, y]) => key(x, y) === k);
    if (onPath.has(k)) l.setStyle({ color: "#e03131", weight: 6, opacity: 1, dashArray: null });
    else if (onBfs.has(k)) l.setStyle({ color: "#1c7ed6", weight: 5, opacity: 1, dashArray: "4 8" });
    else if (isRel) l.setStyle({ color: "#f08c00", weight: 4, opacity: 1, dashArray: "6 6" });
    else l.setStyle({ color: "#868e96", weight: 2, opacity: .8, dashArray: null });
  });
  carte.markers.forEach((m, i) => {
    let col = "#adb5bd";
    if (S.st && S.st.done[i]) col = "#2e9e5b";
    if (S.st && S.st.cur === i) col = "#f08c00";
    if (S.path.includes(i)) col = "#e03131";
    if (i === S.start) col = "#2f6fed";
    if (i === S.end) col = "#7048e8";
    m.setStyle({ fillColor: col });
    const d = S.st ? ` — ${fmt(S.st.dist[i])}${S.st.dist[i] === Infinity ? "" : " " + carte.G.unit}` : "";
    m.setTooltipContent(carte.G.nodes[i].name + d);
  });
}

// ---------- Événements ----------
document.querySelectorAll("#map-tabs button").forEach(b => b.onclick = () => { if (b.dataset.map !== carte.key) loadMap(b.dataset.map); });
$("map-add").onclick = () => {
  carte.addMode = !carte.addMode;
  $("map-add").classList.toggle("on", carte.addMode);
  $("map-add").textContent = carte.addMode ? "✔ Clique sur la carte…" : "➕ Ajouter un point";
};
$("map-cmp").onchange = e => mapRunner.setCompare(e.target.checked);

initMap();
loadMap("pau");
