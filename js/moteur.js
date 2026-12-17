// =====================================================================
//  moteur.js — LES ALGORITHMES (aucun code d'affichage ici)
// ---------------------------------------------------------------------
//  Un graphe G est un objet :
//    G.nodes    : [{name, ...}]            les sommets
//    G.edges    : [{a, b, w}]              les arêtes (a -> b, poids w)
//    G.directed : true / false             graphe orienté ou non
//    G.unit     : "km", "m", "ms"...       unité des poids (affichage)
// =====================================================================

/** Formate une distance : ∞ pour l'infini, 2 décimales max sinon. */
function fmt(d) {
  if (d === Infinity) return "∞";
  return String(Math.round(d * 100) / 100);
}

/** Distance + unité, sans espace en trop quand il n'y a pas d'unité. */
function fmtU(d, unit) {
  return unit ? `${fmt(d)} ${unit}` : fmt(d);
}

/** Listes d'adjacence : adj[i] = [{to, w}, ...] (les voisins de i). */
function adjacency(G) {
  const adj = G.nodes.map(() => []);
  for (const e of G.edges) {
    adj[e.a].push({ to: e.b, w: e.w });
    if (!G.directed) adj[e.b].push({ to: e.a, w: e.w });
  }
  return adj;
}

/** Vrai si au moins une arête a un poids strictement négatif. */
function hasNegative(G) {
  return G.edges.some(e => e.w < 0);
}

// ---------------------------------------------------------------------
//  DIJKSTRA « version tableau » (celle qu'on fait à la main)
//  On enregistre une photo (snapshot) de l'état après chaque étape
//  pour pouvoir rejouer l'algorithme pas à pas.
// ---------------------------------------------------------------------
function dijkstraSteps(G, s, t) {
  const n = G.nodes.length;
  const adj = adjacency(G);
  const name = i => G.nodes[i].name;
  const unit = G.unit || "";

  const dist = Array(n).fill(Infinity); // distance provisoire
  const pred = Array(n).fill(null);     // prédécesseur sur le meilleur chemin
  const done = Array(n).fill(false);    // sommet marqué (distance définitive) ?
  let comparisons = 0;                  // compteur d'opérations (complexité)

  const steps = [];
  const snap = (text, cur, relaxed) => steps.push({
    dist: [...dist], pred: [...pred], done: [...done], cur, relaxed, text, comparisons
  });

  // 1) Initialisation
  dist[s] = 0;
  snap(`<b>Initialisation</b> : d(<b>${name(s)}</b>) = 0, toutes les autres distances valent ∞.`, null, []);

  while (true) {
    // 2) Choisir le sommet NON marqué de plus petite distance
    let u = -1;
    for (let i = 0; i < n; i++) {
      if (done[i]) continue;
      comparisons++;
      if (dist[i] < Infinity && (u === -1 || dist[i] < dist[u])) u = i;
    }
    if (u === -1) break; // plus aucun sommet atteignable

    done[u] = true;
    const relaxed = [];
    const lines = [`On choisit <b>${name(u)}</b> : sommet non marqué de plus petite distance
                    (<b>${fmtU(dist[u], unit)}</b>). On le <b>marque</b> : sa distance est définitive.`];

    // 3) Mettre à jour (« relâcher ») les voisins
    for (const { to, w } of adj[u]) {
      const nd = dist[u] + w;
      comparisons++;
      if (done[to]) {
        // Normalement impossible d'améliorer un sommet marqué… sauf avec un poids négatif !
        if (nd < dist[to]) {
          lines.push(`⚠️ ${name(to)} : ${fmt(dist[u])} + (${fmt(w)}) = <b>${fmt(nd)}</b> &lt; ${fmt(dist[to])},
                      mais ${name(to)} est <b>déjà marqué</b> : Dijkstra ne revient jamais en arrière → <b>erreur</b> !`);
        }
        continue;
      }
      if (nd < dist[to]) {
        lines.push(`→ ${name(to)} : ${fmt(dist[u])} + ${fmt(w)} = <b>${fmt(nd)}</b> &lt; ${fmt(dist[to])}
                    ⇒ <span class="ok-txt">mise à jour</span> (prédécesseur : ${name(u)}).`);
        dist[to] = nd;
        pred[to] = u;
        relaxed.push([u, to]);
      } else {
        lines.push(`→ ${name(to)} : ${fmt(dist[u])} + ${fmt(w)} = ${fmt(nd)} ≥ ${fmt(dist[to])} ⇒ on garde l'ancienne valeur.`);
      }
    }
    snap(lines.join("<br>"), u, relaxed);
    if (u === t) break; // 4) l'arrivée est marquée : c'est fini
  }
  return steps;
}

/** Reconstruit le chemin en remontant les prédécesseurs depuis t. */
function pathFromPred(pred, dist, t) {
  if (dist[t] === Infinity) return [];
  const p = [];
  for (let v = t; v !== null; v = pred[v]) {
    p.push(v);
    if (p.length > pred.length) return []; // sécurité (cycle de prédécesseurs)
  }
  return p.reverse();
}

// ---------------------------------------------------------------------
//  PARCOURS EN LARGEUR (BFS) : chemin avec le MOINS D'ARÊTES
//  (il ignore complètement les poids → sert de comparaison)
// ---------------------------------------------------------------------
function bfsPath(G, s, t) {
  const adj = adjacency(G);
  const pred = Array(G.nodes.length).fill(undefined);
  pred[s] = null;
  const file = [s];
  while (file.length) {
    const u = file.shift();
    if (u === t) break;
    for (const { to } of adj[u]) {
      if (pred[to] === undefined) { pred[to] = u; file.push(to); }
    }
  }
  if (pred[t] === undefined) return [];
  const p = [];
  for (let v = t; v !== null; v = pred[v]) p.push(v);
  return p.reverse();
}

/** Poids total d'un chemin (on prend l'arête la moins chère entre 2 sommets). */
function pathWeight(G, path) {
  const adj = adjacency(G);
  let total = 0;
  for (let k = 0; k + 1 < path.length; k++) {
    const ws = adj[path[k]].filter(x => x.to === path[k + 1]).map(x => x.w);
    total += Math.min(...ws);
  }
  return total;
}

// ---------------------------------------------------------------------
//  BELLMAN-FORD : accepte les poids négatifs (plus lent : O(n·m))
// ---------------------------------------------------------------------
function bellmanFord(G, s) {
  const n = G.nodes.length;
  const arcs = [];
  for (const e of G.edges) {
    arcs.push([e.a, e.b, e.w]);
    if (!G.directed) arcs.push([e.b, e.a, e.w]);
  }
  const dist = Array(n).fill(Infinity), pred = Array(n).fill(null);
  dist[s] = 0;
  for (let k = 0; k < n - 1; k++) {
    let changed = false;
    for (const [a, b, w] of arcs) {
      if (dist[a] + w < dist[b]) { dist[b] = dist[a] + w; pred[b] = a; changed = true; }
    }
    if (!changed) break;
  }
  // Si on peut encore améliorer après n-1 tours : cycle de poids négatif
  const negCycle = arcs.some(([a, b, w]) => dist[a] + w < dist[b]);
  return { dist, pred, negCycle };
}

// ---------------------------------------------------------------------
//  MATRICES (lien avec le programme de maths de BTS SIO)
// ---------------------------------------------------------------------
/** Matrice des poids : W[i][j] = poids de i -> j, ∞ si pas d'arête, 0 sur la diagonale. */
function weightMatrix(G) {
  const n = G.nodes.length;
  const W = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)));
  for (const { to, w, from } of adjacency(G).flatMap((l, i) => l.map(x => ({ ...x, from: i })))) {
    W[from][to] = Math.min(W[from][to], w);
  }
  return W;
}

/** Matrice d'adjacence booléenne M (1 s'il existe une arête i -> j). */
function adjacencyMatrix(G) {
  const n = G.nodes.length;
  const M = Array.from({ length: n }, () => Array(n).fill(0));
  adjacency(G).forEach((l, i) => l.forEach(({ to }) => { M[i][to] = 1; }));
  return M;
}

function matMul(A, B) {
  const n = A.length;
  return A.map((_, i) => Array.from({ length: n }, (_, j) => {
    let s = 0;
    for (let k = 0; k < n; k++) s += A[i][k] * B[k][j];
    return s;
  }));
}

/** M^k : le coefficient (i, j) = nombre de chemins de longueur k de i vers j. */
function matPow(M, k) {
  let R = M;
  for (let p = 1; p < k; p++) R = matMul(R, M);
  return R;
}

// ---------------------------------------------------------------------
//  VERSIONS « RAPIDES » POUR LE BENCHMARK (pas d'historique)
// ---------------------------------------------------------------------
/** Version tableau : on cherche le minimum en parcourant tout → O(n²). */
function dijkstraArray(adj, s) {
  const n = adj.length, dist = Array(n).fill(Infinity), done = Array(n).fill(false);
  dist[s] = 0;
  for (let it = 0; it < n; it++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && (u === -1 || dist[i] < dist[u])) u = i;
    if (u === -1 || dist[u] === Infinity) break;
    done[u] = true;
    for (const { to, w } of adj[u]) if (dist[u] + w < dist[to]) dist[to] = dist[u] + w;
  }
  return dist;
}

/** Tas binaire minimal (file de priorité) : on récupère le minimum en O(log n). */
class MinHeap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item) {            // item = [priorité, valeur]
    const a = this.a; a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]]; i = p;
    }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      while (true) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top;
  }
}

/** Version file de priorité → O((n + m) log n). */
function dijkstraHeap(adj, s) {
  const n = adj.length, dist = Array(n).fill(Infinity);
  dist[s] = 0;
  const h = new MinHeap(); h.push([0, s]);
  while (h.size) {
    const [d, u] = h.pop();
    if (d > dist[u]) continue; // entrée périmée
    for (const { to, w } of adj[u]) {
      if (d + w < dist[to]) { dist[to] = d + w; h.push([dist[to], to]); }
    }
  }
  return dist;
}

/** Graphe aléatoire connexe de n sommets, ~deg voisins chacun, poids 1..100. */
function randomAdj(n, deg = 4) {
  const adj = Array.from({ length: n }, () => []);
  const link = (a, b) => { const w = 1 + Math.floor(Math.random() * 100); adj[a].push({ to: b, w }); adj[b].push({ to: a, w }); };
  for (let i = 1; i < n; i++) link(i, Math.floor(Math.random() * i)); // arbre => connexe
  for (let i = 0; i < n * (deg / 2 - 1); i++) link(Math.floor(Math.random() * n), Math.floor(Math.random() * n));
  return adj;
}

// Export pour Node.js (tests) — ignoré dans le navigateur
if (typeof module !== "undefined") {
  module.exports = { fmt, fmtU, adjacency, hasNegative, dijkstraSteps, pathFromPred, bfsPath, pathWeight,
    bellmanFord, weightMatrix, adjacencyMatrix, matPow, dijkstraArray, dijkstraHeap, randomAdj };
}
