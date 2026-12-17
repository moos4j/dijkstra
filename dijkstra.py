#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Algorithme de Dijkstra — script de démonstration (BTS SIO, mathématiques)
=========================================================================

Aucune bibliothèque externe n'est nécessaire (matplotlib est optionnel,
uniquement pour tracer le graphique du benchmark).

Exemples :
    python dijkstra.py                              # menu interactif
    python dijkstra.py --demo cours                 # exemple du cours, tableau étape par étape
    python dijkstra.py --demo ospf                  # réseau de routeurs (latences en ms)
    python dijkstra.py --demo oriente               # graphe orienté type sujet de BTS
    python dijkstra.py --demo negatif               # le piège du poids négatif
    python dijkstra.py --depart Pau --arrivee Lille # itinéraire entre villes de France
    python dijkstra.py --matrices cours             # matrices du graphe
    python dijkstra.py --bench                      # comparaison O(n²) / O(m log n)
    python dijkstra.py --fichier mon_graphe.py      # graphe exporté depuis la page web
"""

import argparse
import heapq
import math
import random
import time

INF = math.inf


# =====================================================================
#  1. LE GRAPHE
# =====================================================================
class Graphe:
    """Graphe pondéré, représenté par des listes d'adjacence.

    self.voisins["A"] = [("B", 4), ("C", 2)]  signifie :
    une arête A -> B de poids 4 et une arête A -> C de poids 2.
    """

    def __init__(self, sommets, aretes, oriente=False, unite=""):
        self.sommets = list(sommets)
        self.oriente = oriente
        self.unite = unite
        self.aretes = list(aretes)
        self.voisins = {s: [] for s in self.sommets}
        for a, b, poids in self.aretes:
            self.voisins[a].append((b, poids))
            if not oriente:
                self.voisins[b].append((a, poids))

    def __len__(self):
        return len(self.sommets)

    def nb_aretes(self):
        return len(self.aretes)

    def a_poids_negatif(self):
        return any(poids < 0 for _, _, poids in self.aretes)

    def poids(self, a, b):
        """Poids de l'arête a -> b (la moins chère s'il y en a plusieurs)."""
        return min(p for (v, p) in self.voisins[a] if v == b)


def avec_unite(valeur, unite):
    """Affiche une distance : ∞ si infinie, sans « .0 » inutile, avec l'unité."""
    if valeur == INF:
        return "∞"
    texte = str(int(valeur)) if float(valeur).is_integer() else f"{valeur:.2f}"
    return f"{texte} {unite}".strip()


# =====================================================================
#  2. DIJKSTRA — VERSION « TABLEAU » (celle qu'on fait sur une copie)
#     Complexité : O(n²) car on cherche le minimum en parcourant tout.
# =====================================================================
def dijkstra_tableau(g, depart, arrivee=None, afficher=True):
    """Renvoie (dist, pred) et, si afficher=True, imprime le tableau étape par étape."""
    dist = {s: INF for s in g.sommets}   # distance provisoire
    pred = {s: None for s in g.sommets}  # prédécesseur
    marque = set()                       # sommets dont la distance est définitive
    dist[depart] = 0

    lignes = [("Init", dict(dist), dict(pred), set(), None)]

    while len(marque) < len(g):
        # (a) on choisit le sommet NON marqué de plus petite distance
        candidats = [s for s in g.sommets if s not in marque and dist[s] < INF]
        if not candidats:
            break  # les sommets restants sont inaccessibles
        u = min(candidats, key=lambda s: dist[s])
        deja_marques = set(marque)
        marque.add(u)

        # (b) on met à jour ses voisins non marqués
        for v, poids in g.voisins[u]:
            if v in marque:
                if dist[u] + poids < dist[v]:
                    print(f"  ⚠ {u} -> {v} : {dist[u]} + ({poids}) = {dist[u] + poids} < {dist[v]}"
                          f" mais {v} est déjà marqué : Dijkstra n'y revient pas !")
                continue
            if dist[u] + poids < dist[v]:
                dist[v] = dist[u] + poids
                pred[v] = u

        lignes.append((len(lignes), dict(dist), dict(pred), deja_marques, u))
        if u == arrivee:
            break  # l'arrivée est marquée : sa distance est définitive

    if afficher:
        afficher_tableau(g, lignes)
    return dist, pred


def afficher_tableau(g, lignes):
    """Imprime le tableau façon copie de BTS : une ligne par étape, une colonne par sommet."""
    if len(g) > 10:  # trop de colonnes : on affiche un journal plus compact
        for etape, dist, _, _, choisi in lignes[1:]:
            print(f"  Étape {etape:>2} : on marque {choisi:<18} d = {avec_unite(dist[choisi], g.unite)}")
        return

    largeur = max(9, max(len(s) for s in g.sommets) + 2)
    entete = "Étape".ljust(6) + "".join(s.center(largeur) for s in g.sommets) + " | Choisi"
    print(entete)
    print("-" * len(entete))
    for etape, dist, pred, deja_marques, choisi in lignes:
        cases = []
        for s in g.sommets:
            if s in deja_marques:
                case = ""                              # déjà marqué : case vide
            elif s == choisi:
                case = f"[{avec_unite(dist[s], '')}]"  # sommet choisi : entre crochets
            elif dist[s] == INF:
                case = "∞"
            else:
                case = f"{avec_unite(dist[s], '')} ({pred[s]})" if pred[s] else avec_unite(dist[s], "")
            cases.append(case.center(largeur))
        print(str(etape).ljust(6) + "".join(cases) + " | " + (choisi or "–"))


def chemin(pred, arrivee):
    """Reconstruit le chemin en remontant les prédécesseurs depuis l'arrivée."""
    resultat = []
    sommet = arrivee
    while sommet is not None:
        resultat.append(sommet)
        sommet = pred[sommet]
    return resultat[::-1]  # on l'a construit à l'envers


# =====================================================================
#  3. DIJKSTRA — VERSION « FILE DE PRIORITÉ » (heapq)
#     Complexité : O((n + m) log n), bien plus rapide sur un grand graphe.
# =====================================================================
def dijkstra_tas(g, depart):
    dist = {s: INF for s in g.sommets}
    pred = {s: None for s in g.sommets}
    dist[depart] = 0
    tas = [(0, depart)]  # (distance, sommet) : heapq sort toujours le plus petit
    while tas:
        d, u = heapq.heappop(tas)
        if d > dist[u]:
            continue  # entrée périmée : on a trouvé mieux entre-temps
        for v, poids in g.voisins[u]:
            if d + poids < dist[v]:
                dist[v] = d + poids
                pred[v] = u
                heapq.heappush(tas, (dist[v], v))
    return dist, pred


# =====================================================================
#  4. VÉRIFICATION PAR FORCE BRUTE : on essaie TOUS les chemins simples
#     (uniquement pour les petits graphes : le nombre de chemins explose)
# =====================================================================
def tous_les_chemins(g, depart, arrivee):
    resultats = []

    def explorer(sommet, chemin_actuel, longueur):
        if sommet == arrivee:
            resultats.append((longueur, list(chemin_actuel)))
            return
        for v, poids in g.voisins[sommet]:
            if v not in chemin_actuel:  # chemin simple : pas deux fois le même sommet
                chemin_actuel.append(v)
                explorer(v, chemin_actuel, longueur + poids)
                chemin_actuel.pop()

    explorer(depart, [depart], 0)
    return sorted(resultats)


# =====================================================================
#  5. BELLMAN-FORD : accepte les poids négatifs, O(n × m)
# =====================================================================
def bellman_ford(g, depart):
    arcs = [(a, b, p) for a, b, p in g.aretes]
    if not g.oriente:
        arcs += [(b, a, p) for a, b, p in g.aretes]
    dist = {s: INF for s in g.sommets}
    pred = {s: None for s in g.sommets}
    dist[depart] = 0
    for _ in range(len(g) - 1):          # n - 1 tours suffisent
        for a, b, p in arcs:
            if dist[a] + p < dist[b]:
                dist[b] = dist[a] + p
                pred[b] = a
    cycle_negatif = any(dist[a] + p < dist[b] for a, b, p in arcs)
    return dist, pred, cycle_negatif


# =====================================================================
#  6. MATRICES (lien avec le cours de maths)
# =====================================================================
def matrice_poids(g):
    """W[i][j] = poids de l'arête i -> j, ∞ s'il n'y en a pas, 0 sur la diagonale."""
    W = [[0 if i == j else INF for j in g.sommets] for i in g.sommets]
    index = {s: k for k, s in enumerate(g.sommets)}
    for a in g.sommets:
        for b, p in g.voisins[a]:
            W[index[a]][index[b]] = min(W[index[a]][index[b]], p)
    return W


def matrice_adjacence(g):
    W = matrice_poids(g)
    return [[1 if (i != j and W[i][j] != INF) else 0 for j in range(len(g))] for i in range(len(g))]


def produit(A, B):
    n = len(A)
    return [[sum(A[i][k] * B[k][j] for k in range(n)) for j in range(n)] for i in range(n)]


def puissance(M, k):
    R = M
    for _ in range(k - 1):
        R = produit(R, M)
    return R


def afficher_matrice(M, noms, titre):
    print(f"\n{titre}")
    largeur = max(4, max(len(n) for n in noms) + 1)
    print(" " * largeur + "".join(n.rjust(largeur) for n in noms))
    for nom, ligne in zip(noms, M):
        print(nom.rjust(largeur) + "".join(avec_unite(v, "").rjust(largeur) for v in ligne))


# =====================================================================
#  7. LES GRAPHES DE DÉMONSTRATION (identiques à ceux de la page web)
# =====================================================================
def graphe_cours():
    return Graphe("ABCD", [("A", "B", 4), ("A", "C", 2), ("C", "B", 1), ("B", "D", 5), ("C", "D", 8)])


def graphe_ospf():
    """Réseau d'entreprise : les poids sont des latences en millisecondes."""
    return Graphe(
        ["PC", "R1", "R2", "R3", "R4", "R5", "R6", "Serveur", "R7"],
        [("PC", "R1", 2), ("PC", "R2", 5), ("R1", "R3", 7), ("R1", "R4", 3), ("R2", "R4", 1),
         ("R2", "R5", 2), ("R3", "R6", 2), ("R4", "R6", 6), ("R4", "R7", 4), ("R5", "R7", 9),
         ("R6", "Serveur", 3), ("R7", "Serveur", 2), ("R4", "R5", 3)],
        unite="ms")


def graphe_oriente():
    return Graphe("ABCDEF",
                  [("A", "B", 7), ("A", "C", 9), ("A", "F", 14), ("B", "C", 10), ("B", "D", 15),
                   ("C", "D", 11), ("C", "F", 2), ("D", "E", 6), ("F", "E", 9), ("F", "D", 4)],
                  oriente=True)


def graphe_negatif():
    return Graphe("SABT", [("S", "A", 2), ("S", "B", 3), ("B", "A", -2), ("A", "T", 2)], oriente=True)


VILLES = {  # nom : (latitude, longitude)
    "Paris": (48.8566, 2.3522), "Marseille": (43.2965, 5.3698), "Lyon": (45.7640, 4.8357),
    "Toulouse": (43.6047, 1.4442), "Nice": (43.7102, 7.2620), "Nantes": (47.2184, -1.5536),
    "Montpellier": (43.6108, 3.8767), "Strasbourg": (48.5734, 7.7521), "Bordeaux": (44.8378, -0.5792),
    "Lille": (50.6292, 3.0573), "Rennes": (48.1173, -1.6778), "Reims": (49.2583, 4.0317),
    "Dijon": (47.3220, 5.0415), "Clermont-Ferrand": (45.7772, 3.0870), "Limoges": (45.8336, 1.2611),
    "Tours": (47.3941, 0.6848), "Pau": (43.2951, -0.3708), "Bayonne": (43.4929, -1.4748),
    "Brest": (48.3904, -4.4861), "Le Havre": (49.4944, 0.1079), "Grenoble": (45.1885, 5.7245),
    "Metz": (49.1193, 6.1757), "Orléans": (47.9029, 1.9093), "Perpignan": (42.6887, 2.8948),
}
ROUTES = [
    ("Paris", "Lille"), ("Paris", "Reims"), ("Paris", "Le Havre"), ("Paris", "Rennes"), ("Paris", "Orléans"),
    ("Paris", "Dijon"), ("Lille", "Reims"), ("Reims", "Metz"), ("Metz", "Strasbourg"), ("Reims", "Dijon"),
    ("Dijon", "Strasbourg"), ("Dijon", "Lyon"), ("Lyon", "Grenoble"), ("Lyon", "Clermont-Ferrand"),
    ("Lyon", "Marseille"), ("Grenoble", "Marseille"), ("Grenoble", "Nice"), ("Marseille", "Nice"),
    ("Marseille", "Montpellier"), ("Montpellier", "Perpignan"), ("Montpellier", "Toulouse"),
    ("Perpignan", "Toulouse"), ("Montpellier", "Clermont-Ferrand"), ("Toulouse", "Bordeaux"),
    ("Toulouse", "Pau"), ("Toulouse", "Limoges"), ("Toulouse", "Clermont-Ferrand"), ("Bordeaux", "Pau"),
    ("Bordeaux", "Bayonne"), ("Bayonne", "Pau"), ("Bordeaux", "Limoges"), ("Bordeaux", "Nantes"),
    ("Bordeaux", "Tours"), ("Limoges", "Clermont-Ferrand"), ("Limoges", "Tours"), ("Limoges", "Orléans"),
    ("Orléans", "Clermont-Ferrand"), ("Orléans", "Tours"), ("Tours", "Nantes"), ("Nantes", "Rennes"),
    ("Rennes", "Brest"), ("Rennes", "Tours"), ("Paris", "Tours"),
]


def haversine_km(a, b):
    """Distance à vol d'oiseau (km) entre deux points (latitude, longitude)."""
    R = 6371.0
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))


def graphe_france():
    aretes = [(a, b, round(haversine_km(VILLES[a], VILLES[b]))) for a, b in ROUTES]
    return Graphe(list(VILLES), aretes, unite="km")


DEMOS = {
    "cours": (graphe_cours, "A", "D"),
    "ospf": (graphe_ospf, "PC", "Serveur"),
    "oriente": (graphe_oriente, "A", "E"),
    "negatif": (graphe_negatif, "S", "T"),
    "france": (graphe_france, "Pau", "Lille"),
}


def graphe_depuis_fichier(chemin_fichier):
    """Charge un graphe exporté par la page web (variables SOMMETS, ARETES, ORIENTE)."""
    variables = {}
    with open(chemin_fichier, encoding="utf-8") as f:
        exec(f.read(), {}, variables)  # fichier de données écrit par nous-mêmes
    return Graphe(variables["SOMMETS"], variables["ARETES"], variables.get("ORIENTE", False))


# =====================================================================
#  8. LES DÉMONSTRATIONS
# =====================================================================
def titre(texte):
    print("\n" + "=" * 70 + f"\n  {texte}\n" + "=" * 70)


def resoudre(g, depart, arrivee, verifier=True):
    """Déroule Dijkstra, affiche le chemin, puis vérifie le résultat de 3 autres façons."""
    for s in (depart, arrivee):
        if s not in g.sommets:
            print(f"Sommet inconnu : {s!r}. Sommets possibles : {', '.join(g.sommets)}")
            return
    titre(f"Dijkstra de {depart} à {arrivee}  ({len(g)} sommets, {g.nb_aretes()} arêtes"
          f"{', orienté' if g.oriente else ''})")
    if g.a_poids_negatif():
        print("⚠ ATTENTION : ce graphe contient un poids négatif, Dijkstra n'est pas garanti !\n")

    dist, pred = dijkstra_tableau(g, depart, arrivee)
    if dist[arrivee] == INF:
        print(f"\nAucun chemin de {depart} à {arrivee}.")
        return
    print(f"\n➜ Plus court chemin : {' → '.join(chemin(pred, arrivee))}")
    print(f"➜ Longueur          : {avec_unite(dist[arrivee], g.unite)}")

    if not verifier:
        return
    print("\nVérifications :")
    dist_tas, _ = dijkstra_tas(g, depart)
    print(f"  • version heapq       : {avec_unite(dist_tas[arrivee], g.unite)}"
          f"  {'✔' if dist_tas[arrivee] == dist[arrivee] else '✘ différent : cette version ne marque pas les sommets et peut les revoir'}")
    if len(g) <= 12:
        tous = tous_les_chemins(g, depart, arrivee)
        meilleur, ch = tous[0]
        print(f"  • force brute         : {len(tous)} chemins testés, le meilleur vaut "
              f"{avec_unite(meilleur, g.unite)} ({' → '.join(ch)})  {'✔' if meilleur == dist[arrivee] else '✘ Dijkstra s’est trompé !'}")
    dist_bf, pred_bf, cycle = bellman_ford(g, depart)
    if cycle:
        print("  • Bellman-Ford        : cycle de poids négatif détecté, pas de plus court chemin !")
    else:
        print(f"  • Bellman-Ford        : {avec_unite(dist_bf[arrivee], g.unite)} "
              f"({' → '.join(chemin(pred_bf, arrivee))})  {'✔' if dist_bf[arrivee] == dist[arrivee] else '✘ différent !'}")


def montrer_matrices(g, k_max=3):
    titre("Matrices du graphe")
    afficher_matrice(matrice_poids(g), g.sommets, "Matrice des poids W (∞ = pas d'arête) :")
    M = matrice_adjacence(g)
    afficher_matrice(M, g.sommets, "Matrice d'adjacence M :")
    for k in range(2, k_max + 1):
        afficher_matrice(puissance(M, k), g.sommets,
                         f"M^{k} : coefficient (i, j) = nombre de chemins de longueur {k} de i vers j")


# =====================================================================
#  9. BENCHMARK : O(n²) contre O((n + m) log n)
# =====================================================================
def graphe_aleatoire(n, degre=4, graine=None):
    rnd = random.Random(graine)
    noms = [f"S{i}" for i in range(n)]
    aretes = [(noms[i], noms[rnd.randrange(i)], rnd.randint(1, 100)) for i in range(1, n)]  # arbre => connexe
    aretes += [(rnd.choice(noms), rnd.choice(noms), rnd.randint(1, 100)) for _ in range(n * (degre // 2 - 1))]
    return Graphe(noms, aretes)


def benchmark(tailles=(100, 200, 400, 800, 1600, 3200)):
    titre("Benchmark : version tableau O(n²) contre version heapq O((n+m) log n)")
    print(f"{'n':>6} {'m':>7} {'tableau (ms)':>14} {'heapq (ms)':>12} {'gain':>7}  identiques ?")
    mesures = []
    for n in tailles:
        g = graphe_aleatoire(n, graine=n)
        t0 = time.perf_counter()
        d1, _ = dijkstra_tableau(g, "S0", afficher=False)
        t1 = time.perf_counter()
        d2, _ = dijkstra_tas(g, "S0")
        t2 = time.perf_counter()
        ta, th = (t1 - t0) * 1000, (t2 - t1) * 1000
        mesures.append((n, ta, th))
        print(f"{n:>6} {g.nb_aretes():>7} {ta:>14.1f} {th:>12.1f} {ta / th:>6.1f}x  {'✔' if d1 == d2 else '✘'}")
    print("\nQuand n double, le temps de la version tableau est environ multiplié par 4 (n²),"
          "\ncelui de la version heapq à peine plus que par 2 (n log n).")
    try:
        import matplotlib.pyplot as plt
        ns = [m[0] for m in mesures]
        plt.plot(ns, [m[1] for m in mesures], "o-", color="#e03131", label="tableau : O(n²)")
        plt.plot(ns, [m[2] for m in mesures], "o-", color="#2f6fed", label="heapq : O((n+m) log n)")
        plt.xlabel("nombre de sommets n")
        plt.ylabel("temps (ms)")
        plt.title("Complexité de Dijkstra")
        plt.legend()
        plt.grid(alpha=.3)
        plt.savefig("benchmark.png", dpi=150)
        print("Graphique enregistré dans benchmark.png")
    except ImportError:
        print("(installe matplotlib pour obtenir le graphique : pip install matplotlib)")


# =====================================================================
#  10. MENU INTERACTIF
# =====================================================================
def demander_sommet(g, question):
    while True:
        rep = input(f"{question} ({', '.join(g.sommets) if len(g) <= 12 else 'nom de ville'}) : ").strip()
        trouve = [s for s in g.sommets if s.lower() == rep.lower()]
        if trouve:
            return trouve[0]
        print("  Sommet inconnu, réessaie.")


def menu():
    choix = {
        "1": ("Exemple du cours (A, B, C, D)", lambda: resoudre(graphe_cours(), "A", "D")),
        "2": ("Réseau d'entreprise / OSPF", lambda: resoudre(graphe_ospf(), "PC", "Serveur")),
        "3": ("Graphe orienté (type BTS)", lambda: resoudre(graphe_oriente(), "A", "E")),
        "4": ("Le piège du poids négatif", lambda: resoudre(graphe_negatif(), "S", "T")),
        "5": ("Itinéraire entre villes de France", lambda: (lambda g: resoudre(
            g, demander_sommet(g, "Ville de départ"), demander_sommet(g, "Ville d'arrivée")))(graphe_france())),
        "6": ("Matrices du graphe du cours", lambda: montrer_matrices(graphe_cours())),
        "7": ("Benchmark de complexité", benchmark),
    }
    while True:
        print("\n----- Dijkstra : que veux-tu voir ? -----")
        for k, (texte, _) in choix.items():
            print(f"  {k}. {texte}")
        print("  q. Quitter")
        rep = input("> ").strip().lower()
        if rep == "q":
            break
        if rep in choix:
            choix[rep][1]()
        else:
            print("Choix inconnu.")


def main():
    p = argparse.ArgumentParser(description="Démonstrations de l'algorithme de Dijkstra")
    p.add_argument("--demo", choices=DEMOS, help="lance une démonstration prête à l'emploi")
    p.add_argument("--depart", help="ville de départ (graphe des villes de France)")
    p.add_argument("--arrivee", help="ville d'arrivée (graphe des villes de France)")
    p.add_argument("--matrices", choices=DEMOS, help="affiche les matrices d'un graphe")
    p.add_argument("--bench", action="store_true", help="benchmark de complexité")
    p.add_argument("--fichier", help="graphe exporté depuis la page web")
    a = p.parse_args()

    if a.demo:
        fabrique, dep, arr = DEMOS[a.demo]
        resoudre(fabrique(), dep, arr)
    elif a.depart or a.arrivee:
        resoudre(graphe_france(), a.depart or "Pau", a.arrivee or "Paris")
    elif a.matrices:
        montrer_matrices(DEMOS[a.matrices][0]())
    elif a.bench:
        benchmark()
    elif a.fichier:
        g = graphe_depuis_fichier(a.fichier)
        montrer_matrices(g, k_max=2)
        resoudre(g, demander_sommet(g, "Départ"), demander_sommet(g, "Arrivée"))
    else:
        menu()


if __name__ == "__main__":
    main()
