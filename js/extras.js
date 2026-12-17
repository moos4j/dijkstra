// =====================================================================
//  extras.js — Benchmark de complexité + chronomètre de l'oral
// =====================================================================

// ---------------------------------------------------------------------
//  BENCHMARK : O(n²) (tableau) contre O(m log n) (file de priorité)
// ---------------------------------------------------------------------
const BENCH_SIZES = [250, 500, 1000, 2000, 4000, 8000];

/** Temps moyen (ms) d'exécution de f, répété `rep` fois. */
function timeIt(f, rep) {
  const t0 = performance.now();
  for (let r = 0; r < rep; r++) f();
  return (performance.now() - t0) / rep;
}

function runBench() {
  const btn = $("bench-run"), out = [];
  btn.disabled = true; btn.textContent = "⏳ Calcul en cours…";
  let k = 0;
  // un calcul par « tick » pour que la page reste fluide
  const next = () => {
    if (k >= BENCH_SIZES.length) { btn.disabled = false; btn.textContent = "▶ Relancer le benchmark"; return; }
    const n = BENCH_SIZES[k++];
    const adj = randomAdj(n, 4);
    const rep = n <= 1000 ? 5 : 2;
    const a = dijkstraArray(adj, 0), h = dijkstraHeap(adj, 0);
    const same = a.every((d, i) => d === h[i]); // les deux versions doivent donner les mêmes distances
    out.push({ n, m: adj.reduce((s, l) => s + l.length, 0) / 2, tArr: timeIt(() => dijkstraArray(adj, 0), rep), tHeap: timeIt(() => dijkstraHeap(adj, 0), rep), same });
    drawBench(out);
    setTimeout(next, 30);
  };
  next();
}

function drawBench(rows) {
  $("bench-table").innerHTML = `<tr><th>n (sommets)</th><th>m (arêtes)</th><th>Tableau O(n²)</th><th>Tas O(m log n)</th><th>Gain</th><th>Mêmes distances ?</th></tr>` +
    rows.map(r => `<tr><td>${r.n}</td><td>${r.m}</td><td>${r.tArr.toFixed(2)} ms</td><td>${r.tHeap.toFixed(2)} ms</td>
      <td>× ${(r.tArr / Math.max(r.tHeap, 0.001)).toFixed(1)}</td><td>${r.same ? "✅" : "❌"}</td></tr>`).join("");

  // graphique SVG simple : temps en fonction de n
  const W = 640, H = 300, P = 50;
  const maxT = Math.max(...rows.map(r => r.tArr), 1), maxN = BENCH_SIZES[BENCH_SIZES.length - 1];
  const X = n => P + (n / maxN) * (W - 2 * P), Y = t => H - P + 10 - (t / maxT) * (H - 2 * P);
  const line = (key, col) => `<polyline fill="none" stroke="${col}" stroke-width="3" points="${rows.map(r => `${X(r.n)},${Y(r[key])}`).join(" ")}"/>` +
    rows.map(r => `<circle cx="${X(r.n)}" cy="${Y(r[key])}" r="4" fill="${col}"/>`).join("");
  let ticks = "";
  for (let i = 0; i <= 4; i++) {
    const t = maxT * i / 4;
    ticks += `<line x1="${P}" x2="${W - P}" y1="${Y(t)}" y2="${Y(t)}" stroke="#e9ecef"/><text x="${P - 6}" y="${Y(t) + 4}" text-anchor="end">${t.toFixed(0)}</text>`;
  }
  ticks += BENCH_SIZES.map(n => `<text x="${X(n)}" y="${H - P + 28}" text-anchor="middle">${n}</text>`).join("");
  $("bench-chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="chart">
    ${ticks}
    <line x1="${P}" y1="${H - P + 10}" x2="${W - P}" y2="${H - P + 10}" stroke="#333"/>
    <line x1="${P}" y1="${P - 10}" x2="${P}" y2="${H - P + 10}" stroke="#333"/>
    <text x="${W / 2}" y="${H - 4}" text-anchor="middle">nombre de sommets n</text>
    <text x="14" y="${H / 2}" text-anchor="middle" transform="rotate(-90 14 ${H / 2})">temps (ms)</text>
    ${line("tArr", "#e03131")}${line("tHeap", "#2f6fed")}
    <text x="${W - P - 160}" y="${P}" fill="#e03131">● tableau : O(n²)</text>
    <text x="${W - P - 160}" y="${P + 18}" fill="#2f6fed">● tas : O(m log n)</text></svg>`;
}
$("bench-run").onclick = runBench;

// ---------------------------------------------------------------------
//  CHRONOMÈTRE DE L'ORAL : 15 min, 3 intervenants
// ---------------------------------------------------------------------
const chrono = { running: false, elapsed: 0, last: 0, timer: null };

function chronoSegments() {
  return [1, 2, 3].map(i => ({ name: $(`chr-n${i}`).value || `Personne ${i}`, min: +$(`chr-m${i}`).value || 0 }));
}
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function chronoRender() {
  const segs = chronoSegments(), total = segs.reduce((s, x) => s + x.min * 60, 0);
  let acc = 0, cur = segs.length - 1;
  for (let i = 0; i < segs.length; i++) { if (chrono.elapsed < acc + segs[i].min * 60) { cur = i; break; } acc += segs[i].min * 60; }
  const segLeft = acc + segs[cur].min * 60 - chrono.elapsed;
  const left = total - chrono.elapsed;
  $("chr-who").textContent = `🎤 ${segs[cur].name}`;
  $("chr-seg").textContent = segLeft >= 0 ? `${mmss(segLeft)} pour cette partie` : "";
  $("chr-total").textContent = left >= 0 ? `Total restant : ${mmss(left)}` : `⏰ Dépassement : ${mmss(-left)}`;
  const box = $("chrono");
  box.classList.toggle("late", left < 0);
  box.classList.toggle("soon", left >= 0 && segLeft <= 30);
  $("chr-bar").style.width = Math.min(100, chrono.elapsed / total * 100) + "%";
}
function chronoTick() {
  const now = performance.now();
  chrono.elapsed += (now - chrono.last) / 1000; chrono.last = now;
  chronoRender();
}
$("chr-go").onclick = () => {
  chrono.running = !chrono.running;
  $("chr-go").textContent = chrono.running ? "⏸" : "▶";
  if (chrono.running) { chrono.last = performance.now(); chrono.timer = setInterval(chronoTick, 250); }
  else clearInterval(chrono.timer);
};
$("chr-reset").onclick = () => { chrono.elapsed = 0; chronoRender(); };
$("chr-skip").onclick = () => {   // passer directement à l'intervenant suivant
  const segs = chronoSegments(); let acc = 0;
  for (const s of segs) { acc += s.min * 60; if (chrono.elapsed < acc) { chrono.elapsed = acc; break; } }
  chronoRender();
};
$("btn-chrono").onclick = () => $("chrono").classList.toggle("open");
document.querySelectorAll("#chrono input").forEach(i => i.oninput = chronoRender);
chronoRender();

// ---------------------------------------------------------------------
//  Menu : surligner la section visible
// ---------------------------------------------------------------------
const navLinks = [...document.querySelectorAll("nav a[href^='#']")];
const obs = new IntersectionObserver(entries => entries.forEach(en => {
  if (en.isIntersecting) navLinks.forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id));
}), { rootMargin: "-40% 0px -55% 0px" });
document.querySelectorAll("main > section[id]").forEach(s => obs.observe(s));
