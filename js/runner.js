// =====================================================================
//  runner.js — Lecteur pas à pas, partagé par le Labo (SVG) et la Carte
// ---------------------------------------------------------------------
//  Les éléments HTML sont trouvés par leur id : `${prefix}-start`,
//  `${prefix}-next`, `${prefix}-explain`... (absents = ignorés).
//  `paint(state)` est la fonction qui dessine le graphe (SVG ou carte).
// =====================================================================

const $ = id => document.getElementById(id);
let activeRunner = null; // le dernier lecteur utilisé (raccourcis clavier)

class Runner {
  constructor({ prefix, getGraph, paint, autoDelay = 1400 }) {
    this.prefix = prefix;
    this.getGraph = getGraph;
    this.paint = paint;
    this.autoDelay = autoDelay;
    this.start = null; this.end = null;
    this.steps = []; this.idx = 0; this.timer = null;
    this.quiz = false; this.score = { ok: 0, total: 0 }; this.quizMsg = "";
    this.compare = false;
    this.bindButtons();
  }

  el(key) { return $(`${this.prefix}-${key}`); }

  bindButtons() {
    const on = (key, fn) => { const e = this.el(key); if (e) e.addEventListener("click", () => { activeRunner = this; fn(); }); };
    on("prev", () => this.go(this.idx - 1));
    on("next", () => this.go(this.idx + 1));
    on("fin", () => this.go(this.steps.length - 1));
    on("auto", () => this.toggleAuto());
    on("reset", () => { this.start = this.end = null; this.update(); });
    for (const key of ["start", "end"]) {
      const sel = this.el(key);
      if (!sel) continue;
      sel.addEventListener("change", e => {
        activeRunner = this;
        const v = e.target.value === "" ? null : +e.target.value;
        this[key] = v;
        if (this.start === this.end) this.end = null;
        this.update();
      });
    }
  }

  // ---------- sélection départ / arrivée ----------
  refreshSelects() {
    const G = this.getGraph();
    const opts = G.nodes.map((n, i) => `<option value="${i}">${n.name}</option>`).join("");
    for (const key of ["start", "end"]) {
      const sel = this.el(key);
      if (!sel) continue;
      sel.innerHTML = `<option value="">— choisir —</option>` + opts;
      sel.value = this[key] === null ? "" : this[key];
    }
  }

  /** Clic sur un sommet : 1er clic = départ, 2e = arrivée, ensuite on recommence. */
  pick(i) {
    activeRunner = this;
    if (this.quiz && this.steps.length && this.idx < this.steps.length - 1) return this.answer(i);
    if (this.start === null) this.start = i;
    else if (this.end === null && i !== this.start) this.end = i;
    else { this.start = i; this.end = null; }
    this.update();
  }

  setEnds(s, t) { this.start = s; this.end = t; this.update(); }

  /** À appeler quand le graphe a changé (sommet ajouté, poids modifié…). */
  graphChanged() {
    const n = this.getGraph().nodes.length;
    if (this.start !== null && this.start >= n) this.start = null;
    if (this.end !== null && this.end >= n) this.end = null;
    this.refreshSelects();
    this.update();
  }

  update() {
    this.stopAuto();
    this.refreshSelects();
    this.score = { ok: 0, total: 0 }; this.quizMsg = "";
    if (this.start !== null && this.end !== null) this.steps = dijkstraSteps(this.getGraph(), this.start, this.end);
    else this.steps = [];
    this.idx = 0;
    this.render();
  }

  // ---------- navigation ----------
  go(i) {
    if (!this.steps.length) return;
    this.stopAuto();
    this.quizMsg = "";
    this.idx = Math.max(0, Math.min(this.steps.length - 1, i));
    this.render();
  }
  toggleAuto() {
    if (this.timer) return this.stopAuto();
    if (!this.steps.length || this.idx >= this.steps.length - 1) return;
    this.el("auto").textContent = "⏸ Pause";
    this.timer = setInterval(() => {
      if (this.idx < this.steps.length - 1) { this.idx++; this.render(); } else this.stopAuto();
    }, this.autoDelay);
  }
  stopAuto() {
    if (!this.timer) return;
    clearInterval(this.timer); this.timer = null;
    const b = this.el("auto"); if (b) b.textContent = "▶▶ Auto";
  }

  // ---------- mode exercice ----------
  setQuiz(on) { this.quiz = on; this.update(); }

  /** L'élève clique sur le sommet qu'il pense être choisi à l'étape suivante. */
  answer(i) {
    const G = this.getGraph(), st = this.steps[this.idx];
    const expected = this.steps[this.idx + 1].cur;
    // sommets acceptables : non marqués et de distance minimale (en cas d'égalité)
    let min = Infinity;
    st.dist.forEach((d, v) => { if (!st.done[v] && d < min) min = d; });
    this.score.total++;
    if (!st.done[i] && st.dist[i] === min) {
      this.score.ok++;
      this.quizMsg = `<div class="quiz ok">✅ Bravo, <b>${G.nodes[i].name}</b> est bien le sommet non marqué de plus petite distance (${fmt(min)}).` +
        (i !== expected ? ` Égalité : l'algorithme prend ${G.nodes[expected].name} (le premier de la liste).` : "") + `</div>`;
      this.idx++;
    } else {
      const why = st.done[i] ? "il est déjà marqué" : `sa distance (${fmt(st.dist[i])}) n'est pas la plus petite`;
      this.quizMsg = `<div class="quiz ko">❌ Non : ${G.nodes[i].name}, ${why}. Regarde le tableau : parmi les sommets <b>non marqués</b>, lequel a la plus petite distance ?</div>`;
    }
    this.render();
  }

  // ---------- comparaison avec d'autres algorithmes ----------
  setCompare(on) { this.compare = on; this.render(); }

  compareHTML(G, last) {
    const s = this.start, t = this.end;
    const dPath = pathFromPred(last.pred, last.dist, t);
    const marked = last.done.filter(Boolean).length;
    const bfs = bfsPath(G, s, t);
    const bf = bellmanFord(G, s);
    const bfPath = bf.negCycle ? [] : pathFromPred(bf.pred, bf.dist, t);
    const names = p => p.length ? p.map(i => G.nodes[i].name).join(" → ") : "aucun";
    const u = G.unit || "";
    let html = `<table class="cmp"><tr><th>Algorithme</th><th>Chemin trouvé</th><th>Longueur</th><th>Arêtes</th></tr>
      <tr><td><b>Dijkstra</b></td><td>${names(dPath)}</td><td>${fmtU(last.dist[t], u)}</td><td>${Math.max(0, dPath.length - 1)}</td></tr>
      <tr><td><b>BFS</b> <small>(ignore les poids)</small></td><td>${names(bfs)}</td><td>${bfs.length ? fmtU(pathWeight(G, bfs), u) : "–"}</td><td>${Math.max(0, bfs.length - 1)}</td></tr>
      <tr><td><b>Bellman-Ford</b></td><td>${bf.negCycle ? "cycle négatif !" : names(bfPath)}</td><td>${bf.negCycle ? "–∞" : fmtU(bf.dist[t], u)}</td><td>${Math.max(0, bfPath.length - 1)}</td></tr></table>`;
    html += `<p class="hint">Dijkstra a marqué <b>${marked}</b> sommet(s) sur ${G.nodes.length} et fait <b>${last.comparisons}</b> comparaisons.</p>`;
    if (bfs.length && pathWeight(G, bfs) > last.dist[t])
      html += `<p class="hint">💡 Le chemin avec le moins d'arêtes (en pointillés bleus) n'est <b>pas</b> le plus court : il faut tenir compte des poids.</p>`;
    if (!bf.negCycle && bf.dist[t] < last.dist[t])
      html += `<p class="warn-txt">⚠️ Bellman-Ford trouve mieux que Dijkstra : à cause du poids négatif, Dijkstra s'est <b>trompé</b>.</p>`;
    return { html, bfs };
  }

  // ---------- affichage ----------
  render() {
    const G = this.getGraph();
    const has = this.steps.length > 0;
    const st = has ? this.steps[this.idx] : null;
    const last = has && this.idx === this.steps.length - 1;
    const atEnd = !has || this.idx >= this.steps.length - 1;
    const set = (key, prop, val) => { const e = this.el(key); if (e) e[prop] = val; };

    set("prev", "disabled", !has || this.idx === 0);
    set("next", "disabled", atEnd);
    set("auto", "disabled", atEnd);
    set("fin", "disabled", atEnd);

    // Avertissement poids négatif
    const warn = this.el("warn");
    if (warn) warn.style.display = hasNegative(G) ? "block" : "none";

    // Explication de l'étape
    let explain;
    if (!has) explain = this.start === null ? "Choisis un point de <b>départ</b> (clic sur un sommet ou liste déroulante)."
                                            : "Choisis maintenant le point d'<b>arrivée</b>.";
    else {
      explain = st.text;
      if (this.quiz && !last) explain += `<div class="quiz ask">❓ <b>À toi :</b> quel sommet l'algorithme va-t-il choisir maintenant ? Clique dessus. <span class="score">Score : ${this.score.ok} / ${this.score.total}</span></div>`;
      explain += this.quizMsg;
    }
    set("explain", "innerHTML", explain);
    set("info", "textContent", has ? `Étape ${this.idx} / ${this.steps.length - 1}` : "");

    // Résultat final
    const path = last ? pathFromPred(st.pred, st.dist, this.end) : [];
    const res = this.el("result");
    if (res) {
      res.style.display = last ? "block" : "none";
      if (last && path.length)
        res.innerHTML = `✅ <b>Plus court chemin</b> : ${path.map(i => G.nodes[i].name).join(" → ")}<br>
          <b>Longueur : ${fmtU(st.dist[this.end], G.unit)}</b> — obtenu en remontant les prédécesseurs depuis l'arrivée.` +
          (this.quiz ? `<br>🎓 Score exercice : <b>${this.score.ok} / ${this.score.total}</b>` : "");
      else if (last) res.innerHTML = "❌ Aucun chemin entre ces deux sommets.";
    }

    // Comparaison
    let bfs = [];
    const cmp = this.el("compare");
    if (cmp) {
      if (this.compare && has) {
        const c = this.compareHTML(G, this.steps[this.steps.length - 1]);
        cmp.innerHTML = c.html; bfs = c.bfs; cmp.style.display = "block";
      } else cmp.style.display = "none";
    }

    this.renderDistTable(G, st);
    this.renderPaperTable(G);
    this.paint({ st, last, path, start: this.start, end: this.end, bfs });
  }

  /** Tableau vertical : une ligne par sommet (distance, prédécesseur, état). */
  renderDistTable(G, st) {
    const tbl = this.el("dist");
    if (!tbl) return;
    let html = `<tr><th>Sommet</th><th>Distance (${G.unit || ""})</th><th>Préd.</th><th>État</th></tr>`;
    G.nodes.forEach((n, i) => {
      const etat = !st ? "" : st.cur === i ? '<span class="tag cur">courant</span>'
        : st.done[i] ? '<span class="tag ok">marqué</span>' : '<span class="tag wait">en attente</span>';
      html += `<tr><td class="l">${n.name}</td><td>${st ? fmt(st.dist[i]) : ""}</td>
               <td>${st && st.pred[i] !== null ? G.nodes[st.pred[i]].name : ""}</td><td>${etat}</td></tr>`;
    });
    tbl.innerHTML = html;
  }

  /** Tableau « papier » façon copie de BTS : une ligne par étape, une colonne par sommet. */
  renderPaperTable(G) {
    const tbl = this.el("paper");
    if (!tbl) return;
    if (!this.steps.length) { tbl.innerHTML = `<tr><td class="hint">Choisis un départ et une arrivée.</td></tr>`; return; }
    let html = `<tr><th>Étape</th>${G.nodes.map(n => `<th>${n.name}</th>`).join("")}<th>Choisi</th></tr>`;
    for (let k = 0; k <= this.idx; k++) {
      const st = this.steps[k], prev = k > 0 ? this.steps[k - 1] : null;
      html += `<tr class="${k === this.idx ? "now" : ""}"><td>${k === 0 ? "Init" : k}</td>`;
      G.nodes.forEach((_, v) => {
        if (prev && prev.done[v]) { html += `<td class="gone"></td>`; return; }
        if (st.cur === v) { html += `<td class="chosen">${fmt(st.dist[v])}</td>`; return; }
        const d = st.dist[v], p = st.pred[v];
        html += `<td>${d === Infinity ? "∞" : fmt(d) + (p !== null ? ` <small>(${G.nodes[p].name})</small>` : "")}</td>`;
      });
      html += `<td><b>${st.cur === null ? "–" : G.nodes[st.cur].name}</b></td></tr>`;
    }
    tbl.innerHTML = html;
  }
}

// Raccourcis clavier (pratique avec une télécommande de présentation)
document.addEventListener("keydown", e => {
  if (!activeRunner || ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
  if (e.key === "ArrowRight" || e.key === "PageDown") { activeRunner.go(activeRunner.idx + 1); e.preventDefault(); }
  if (e.key === "ArrowLeft" || e.key === "PageUp") { activeRunner.go(activeRunner.idx - 1); e.preventDefault(); }
  if (e.key === "End") { activeRunner.go(activeRunner.steps.length - 1); e.preventDefault(); }
});
