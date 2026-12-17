// =====================================================================
//  labo.js — Éditeur de graphe (SVG, fonctionne hors ligne)
// =====================================================================

// ---------- Graphes prédéfinis (coordonnées dans un repère 800 x 460) ----------
const PRESETS = {
  cours: {
    label: "Exemple du cours (A, B, C, D)", unit: "", directed: false, start: 0, end: 3,
    nodes: [["A", 110, 230], ["B", 400, 80], ["C", 400, 380], ["D", 690, 230]],
    edges: [[0, 1, 4], [0, 2, 2], [2, 1, 1], [1, 3, 5], [2, 3, 8]]
  },
  reseau: {
    label: "Réseau d'entreprise — routage OSPF (latences en ms)", unit: "ms", directed: false, start: 0, end: 7,
    nodes: [["PC", 60, 230], ["R1", 200, 110], ["R2", 200, 350], ["R3", 380, 60], ["R4", 380, 230],
            ["R5", 380, 400], ["R6", 570, 140], ["Serveur", 740, 260], ["R7", 570, 360]],
    edges: [[0, 1, 2], [0, 2, 5], [1, 3, 7], [1, 4, 3], [2, 4, 1], [2, 5, 2], [3, 6, 2], [4, 6, 6],
            [4, 8, 4], [5, 8, 9], [6, 7, 3], [8, 7, 2], [4, 5, 3]]
  },
  oriente: {
    label: "Graphe orienté (type sujet de BTS)", unit: "", directed: true, start: 0, end: 4,
    nodes: [["A", 90, 230], ["B", 270, 80], ["C", 300, 260], ["D", 560, 90], ["E", 720, 260], ["F", 480, 400]],
    edges: [[0, 1, 7], [0, 2, 9], [0, 5, 14], [1, 2, 10], [1, 3, 15], [2, 3, 11], [2, 5, 2],
            [3, 4, 6], [5, 4, 9], [5, 3, 4]]
  },
  negatif: {
    label: "⚠️ Piège : un poids négatif", unit: "", directed: true, start: 0, end: 3,
    nodes: [["S", 100, 230], ["A", 400, 90], ["B", 400, 380], ["T", 700, 230]],
    edges: [[0, 1, 2], [0, 2, 3], [2, 1, -2], [1, 3, 2]]
  },
  vide: { label: "Vide — dessine ton propre graphe", unit: "", directed: false, start: null, end: null, nodes: [], edges: [] }
};

const R_NODE = 22;                 // rayon d'un sommet
const SVGNS = "http://www.w3.org/2000/svg";
const lab = {
  G: null,                         // graphe courant
  mode: "move",                    // move | node | edge | delete
  edgeFrom: null,                  // 1er sommet sélectionné en mode « arête »
  drag: null,                      // {i, moved}
  lastState: null
};

const labRunner = new Runner({ prefix: "lab", getGraph: () => lab.G, paint: st => { lab.lastState = st; drawLab(); } });

// ---------- Chargement d'un graphe prédéfini ----------
function loadPreset(key) {
  const P = PRESETS[key];
  lab.G = {
    unit: P.unit, directed: P.directed,
    nodes: P.nodes.map(([name, x, y]) => ({ name, x, y })),
    edges: P.edges.map(([a, b, w]) => ({ a, b, w }))
  };
  $("lab-directed").checked = P.directed;
  lab.edgeFrom = null;
  labRunner.start = P.start; labRunner.end = P.end;
  labRunner.graphChanged();
  renderMatrices();
}

// ---------- Utilitaires ----------
function svgPoint(evt) {
  const svg = $("lab-svg"), pt = svg.createSVGPoint();
  pt.x = evt.clientX; pt.y = evt.clientY;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}
function nextName() {
  const used = new Set(lab.G.nodes.map(n => n.name));
  for (let c = 65; c <= 90; c++) if (!used.has(String.fromCharCode(c))) return String.fromCharCode(c);
  return "S" + lab.G.nodes.length;
}
function el(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function askWeight(def) {
  const v = prompt("Poids de l'arête (nombre, négatif autorisé pour tester le piège) :", def);
  if (v === null || v.trim() === "" || isNaN(+v.replace(",", "."))) return null;
  return +v.replace(",", ".");
}
function changed() { labRunner.graphChanged(); renderMatrices(); }

// ---------- Dessin ----------
function drawLab() {
  const svg = $("lab-svg"), G = lab.G, S = lab.lastState || {};
  svg.querySelectorAll(".g").forEach(g => g.remove());
  const gE = el("g", { class: "g" }, svg), gN = el("g", { class: "g" }, svg);

  const onPath = new Set();
  (S.path || []).forEach((v, k, p) => { if (k) onPath.add(p[k - 1] + ">" + v); });
  const onBfs = new Set();
  (S.bfs || []).forEach((v, k, p) => { if (k) onBfs.add(p[k - 1] + ">" + v); });
  const has = (set, a, b) => set.has(a + ">" + b) || (!G.directed && set.has(b + ">" + a));

  G.edges.forEach((e, idx) => {
    const A = G.nodes[e.a], B = G.nodes[e.b];
    // courbe si l'arc inverse existe (graphe orienté)
    const twin = G.directed && G.edges.some(f => f.a === e.b && f.b === e.a);
    const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len, bend = twin ? 28 : 0;
    const cx = (A.x + B.x) / 2 + nx * bend, cy = (A.y + B.y) / 2 + ny * bend;
    // raccourcir la fin pour que la flèche touche le bord du cercle
    const ex = B.x - (B.x - cx) / Math.hypot(B.x - cx, B.y - cy) * (R_NODE + 2);
    const ey = B.y - (B.y - cy) / Math.hypot(B.x - cx, B.y - cy) * (R_NODE + 2);

    let cls = "edge";
    if (has(onPath, e.a, e.b)) cls += " path";
    else if (S.st && S.st.relaxed.some(([x, y]) => (x === e.a && y === e.b) || (!G.directed && x === e.b && y === e.a))) cls += " relax";
    if (has(onBfs, e.a, e.b)) cls += " bfs";
    if (e.w < 0) cls += " neg";

    const d = `M${A.x},${A.y} Q${cx},${cy} ${G.directed ? ex : B.x},${G.directed ? ey : B.y}`;
    el("path", { d, class: "hit", "data-edge": idx }, gE); // zone de clic large
    el("path", { d, class: cls, "marker-end": G.directed ? "url(#arrow)" : "" }, gE);

    // étiquette du poids (au milieu de la courbe)
    const lx = 0.25 * A.x + 0.5 * cx + 0.25 * B.x, ly = 0.25 * A.y + 0.5 * cy + 0.25 * B.y;
    const g = el("g", { class: "wlabel" + (e.w < 0 ? " neg" : ""), "data-edge": idx }, gE);
    const txt = fmt(e.w), wbox = 10 + 8 * txt.length;
    el("rect", { x: lx - wbox / 2, y: ly - 11, width: wbox, height: 22, rx: 6 }, g);
    el("text", { x: lx, y: ly + 5 }, g).textContent = txt;
  });

  G.nodes.forEach((n, i) => {
    let col = "#ced4da";
    const st = S.st;
    if (st && st.done[i]) col = "#2e9e5b";
    if (st && st.cur === i) col = "#f08c00";
    if ((S.path || []).includes(i)) col = "#e03131";
    if (i === S.start) col = "#2f6fed";
    if (i === S.end) col = "#7048e8";
    const g = el("g", { class: "node" + (lab.edgeFrom === i ? " sel" : ""), "data-node": i }, gN);
    el("circle", { cx: n.x, cy: n.y, r: R_NODE, fill: col }, g);
    el("text", { x: n.x, y: n.y + 5, class: "name" }, g).textContent = n.name.length > 4 ? n.name.slice(0, 4) : n.name;
    if (n.name.length > 4) el("text", { x: n.x, y: n.y + R_NODE + 14, class: "sub" }, g).textContent = n.name;
    // distance provisoire au-dessus du sommet
    if (st) {
      const d = st.dist[i];
      el("text", { x: n.x, y: n.y - R_NODE - 7, class: "dist" + (st.done[i] ? " final" : "") }, g).textContent = fmt(d);
    }
  });

  $("lab-empty").style.display = G.nodes.length ? "none" : "block";
}

// ---------- Matrices (onglet « Matrices ») ----------
function renderMatrices() {
  const G = lab.G, names = G.nodes.map(n => n.name);
  const box = $("lab-matrices");
  if (!G.nodes.length) { box.innerHTML = `<p class="hint">Graphe vide.</p>`; return; }
  const k = +$("lab-k").value;
  const table = (M, f, hi) => `<table class="mat"><tr><th></th>${names.map(n => `<th>${n}</th>`).join("")}</tr>` +
    M.map((row, i) => `<tr><th>${names[i]}</th>${row.map((v, j) => `<td class="${hi && hi(v, i, j) ? "hi" : ""}">${f(v)}</td>`).join("")}</tr>`).join("") + `</table>`;

  const W = weightMatrix(G), M = adjacencyMatrix(G), Mk = matPow(M, k);
  box.innerHTML = `
    <h4>Matrice des poids W</h4>
    <p class="hint">W[i][j] = poids de l'arête i → j ; ∞ s'il n'y a pas d'arête. ${G.directed ? "Graphe orienté : W n'est pas symétrique." : "Graphe non orienté : W est symétrique."}</p>
    ${table(W, fmt)}
    <h4>Matrice d'adjacence M et puissance M<sup>${k}</sup></h4>
    <p class="hint">Le coefficient (i, j) de M<sup>k</sup> = <b>nombre de chemins de longueur k</b> (k arêtes) de i vers j. C'est le lien avec le cours de maths sur les graphes.</p>
    <div class="mats">
      <div><b>M</b>${table(M, String, v => v > 0)}</div>
      ${k > 1 ? `<div><b>M<sup>${k}</sup></b>${table(Mk, String, v => v > 0)}</div>` : ""}
    </div>`;
}

// ---------- Interactions souris ----------
function setMode(m) {
  lab.mode = m; lab.edgeFrom = null;
  document.querySelectorAll("#lab-tools [data-mode]").forEach(b => b.classList.toggle("active", b.dataset.mode === m));
  const help = {
    move: "Clic sur un sommet = départ puis arrivée. Glisser un sommet pour le déplacer. Clic sur un poids pour le modifier.",
    node: "Clique dans une zone vide pour ajouter un sommet. Clic sur un sommet pour le renommer.",
    edge: "Clique sur un premier sommet, puis sur un second : une arête est créée (ou son poids modifié).",
    delete: "Clique sur un sommet ou une arête pour le supprimer."
  };
  $("lab-help").textContent = help[m];
  drawLab();
}

function deleteNode(i) {
  const G = lab.G;
  G.nodes.splice(i, 1);
  G.edges = G.edges.filter(e => e.a !== i && e.b !== i).map(e => ({ a: e.a > i ? e.a - 1 : e.a, b: e.b > i ? e.b - 1 : e.b, w: e.w }));
  for (const k of ["start", "end"]) {
    if (labRunner[k] === i) labRunner[k] = null;
    else if (labRunner[k] > i) labRunner[k]--;
  }
  changed();
}

function initLab() {
  const svg = $("lab-svg");

  svg.addEventListener("pointerdown", evt => {
    activeRunner = labRunner;
    const nodeEl = evt.target.closest("[data-node]");
    const edgeEl = evt.target.closest("[data-edge]");
    const p = svgPoint(evt), G = lab.G;

    if (nodeEl) {
      const i = +nodeEl.dataset.node;
      if (lab.mode === "move") { lab.drag = { i, moved: false, x0: p.x, y0: p.y }; svg.setPointerCapture(evt.pointerId); }
      else if (lab.mode === "delete") deleteNode(i);
      else if (lab.mode === "node") {
        const nm = prompt("Nom du sommet :", G.nodes[i].name);
        if (nm && nm.trim()) { G.nodes[i].name = nm.trim(); changed(); }
      } else if (lab.mode === "edge") {
        if (lab.edgeFrom === null) { lab.edgeFrom = i; drawLab(); }
        else if (lab.edgeFrom !== i) {
          const a = lab.edgeFrom, b = i;
          const ex = G.edges.find(e => (e.a === a && e.b === b) || (!G.directed && e.a === b && e.b === a));
          const A = G.nodes[a], B = G.nodes[b];
          const w = askWeight(ex ? ex.w : Math.max(1, Math.round(Math.hypot(A.x - B.x, A.y - B.y) / 40)));
          if (w !== null) { if (ex) ex.w = w; else G.edges.push({ a, b, w }); }
          lab.edgeFrom = null; changed();
        }
      }
      return;
    }
    // arête : en mode « supprimer » toute l'arête est cliquable, sinon seulement l'étiquette du poids
    if (edgeEl && (lab.mode === "delete" || edgeEl.classList.contains("wlabel"))) {
      const idx = +edgeEl.dataset.edge;
      if (lab.mode === "delete") { G.edges.splice(idx, 1); changed(); }
      else { const w = askWeight(G.edges[idx].w); if (w !== null) { G.edges[idx].w = w; changed(); } }
      return;
    }
    // clic dans le vide
    if (lab.mode === "node") {
      G.nodes.push({ name: nextName(), x: Math.round(p.x), y: Math.round(p.y) });
      changed();
    } else if (lab.mode === "edge") { lab.edgeFrom = null; drawLab(); }
  });

  svg.addEventListener("pointermove", evt => {
    if (!lab.drag) return;
    const p = svgPoint(evt), n = lab.G.nodes[lab.drag.i];
    if (!lab.drag.moved && Math.hypot(p.x - lab.drag.x0, p.y - lab.drag.y0) < 4) return;
    lab.drag.moved = true;
    n.x = Math.max(R_NODE, Math.min(800 - R_NODE, Math.round(p.x)));
    n.y = Math.max(R_NODE + 16, Math.min(460 - R_NODE, Math.round(p.y)));
    drawLab();
  });
  svg.addEventListener("pointerup", () => {
    if (!lab.drag) return;
    const { i, moved } = lab.drag;
    lab.drag = null;
    if (!moved) labRunner.pick(i); // simple clic = choisir départ / arrivée (ou répondre à l'exercice)
  });

  // barre d'outils
  document.querySelectorAll("#lab-tools [data-mode]").forEach(b => b.onclick = () => setMode(b.dataset.mode));
  const sel = $("lab-preset");
  sel.innerHTML = Object.entries(PRESETS).map(([k, P]) => `<option value="${k}">${P.label}</option>`).join("");
  sel.onchange = () => loadPreset(sel.value);
  $("lab-directed").onchange = e => { lab.G.directed = e.target.checked; changed(); };
  $("lab-quiz").onchange = e => labRunner.setQuiz(e.target.checked);
  $("lab-cmp").onchange = e => labRunner.setCompare(e.target.checked);
  $("lab-k").oninput = () => { $("lab-kval").textContent = $("lab-k").value; renderMatrices(); };
  $("lab-export").onclick = exportPython;

  // onglets Tableau / Distances / Matrices
  document.querySelectorAll("#lab-tabs button").forEach(b => b.onclick = () => {
    document.querySelectorAll("#lab-tabs button").forEach(x => x.classList.toggle("active", x === b));
    document.querySelectorAll(".lab-pane").forEach(p => p.style.display = p.id === b.dataset.pane ? "block" : "none");
  });

  loadPreset("cours"); // d'abord le graphe…
  setMode("move");     // …puis le mode (qui redessine)
}

/** Copie le graphe au format du script Python (pour vérifier le résultat en direct). */
function exportPython() {
  const G = lab.G;
  const txt = `# Graphe exporté depuis la page web\nSOMMETS = ${JSON.stringify(G.nodes.map(n => n.name))}\n` +
    `ARETES = [${G.edges.map(e => `(${JSON.stringify(G.nodes[e.a].name)}, ${JSON.stringify(G.nodes[e.b].name)}, ${e.w})`).join(", ")}]\n` +
    `ORIENTE = ${G.directed ? "True" : "False"}\n`;
  const done = () => alert("Graphe copié ! Colle-le dans un fichier mon_graphe.py puis lance :\npython dijkstra.py --fichier mon_graphe.py");
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, () => prompt("Copie ce texte :", txt));
  else prompt("Copie ce texte (Ctrl+C) :", txt);
}

initLab();
