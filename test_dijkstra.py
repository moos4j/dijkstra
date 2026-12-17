# -*- coding: utf-8 -*-
"""Tests automatiques du script dijkstra.py.

Lancer :  python -m unittest -v test_dijkstra
"""
import contextlib
import io
import unittest

from dijkstra import (INF, Graphe, bellman_ford, chemin, dijkstra_tableau, dijkstra_tas, graphe_aleatoire,
                      graphe_cours, graphe_france, graphe_negatif, graphe_oriente, graphe_ospf,
                      matrice_adjacence, puissance, tous_les_chemins)


def dijkstra_silencieux(g, depart, arrivee=None):
    """Dijkstra version tableau, sans rien afficher."""
    with contextlib.redirect_stdout(io.StringIO()):
        return dijkstra_tableau(g, depart, arrivee, afficher=False)


class TestExemplesDuCours(unittest.TestCase):
    def test_exemple_du_cours(self):
        dist, pred = dijkstra_silencieux(graphe_cours(), "A", "D")
        self.assertEqual(dist["D"], 8)
        self.assertEqual(chemin(pred, "D"), ["A", "C", "B", "D"])

    def test_reseau_ospf(self):
        dist, pred = dijkstra_silencieux(graphe_ospf(), "PC", "Serveur")
        self.assertEqual(dist["Serveur"], 11)
        self.assertEqual(chemin(pred, "Serveur"), ["PC", "R1", "R4", "R7", "Serveur"])

    def test_graphe_oriente(self):
        dist, pred = dijkstra_silencieux(graphe_oriente(), "A", "E")
        self.assertEqual(dist["E"], 20)
        self.assertEqual(chemin(pred, "E"), ["A", "C", "F", "E"])

    def test_villes_de_france(self):
        dist, pred = dijkstra_silencieux(graphe_france(), "Pau", "Lille")
        self.assertEqual(dist["Lille"], 880)  # même résultat que sur la page web
        self.assertEqual(chemin(pred, "Lille"), ["Pau", "Bordeaux", "Tours", "Paris", "Lille"])


class TestCasParticuliers(unittest.TestCase):
    def test_depart_egal_arrivee(self):
        dist, pred = dijkstra_silencieux(graphe_cours(), "A", "A")
        self.assertEqual(dist["A"], 0)
        self.assertEqual(chemin(pred, "A"), ["A"])

    def test_sommet_inaccessible(self):
        g = Graphe("ABC", [("A", "B", 1)])
        dist, _ = dijkstra_silencieux(g, "A")
        self.assertEqual(dist["C"], INF)

    def test_oriente_sens_interdit(self):
        g = Graphe("AB", [("A", "B", 1)], oriente=True)
        dist, _ = dijkstra_silencieux(g, "B")
        self.assertEqual(dist["A"], INF)  # on ne peut pas remonter un arc

    def test_poids_negatif_piege(self):
        g = graphe_negatif()
        dist, _ = dijkstra_silencieux(g, "S", "T")
        dist_bf, _, cycle = bellman_ford(g, "S")
        self.assertFalse(cycle)
        self.assertEqual(dist_bf["T"], 3)  # la bonne réponse
        self.assertEqual(dist["T"], 4)     # Dijkstra se trompe : c'est le piège attendu

    def test_cycle_negatif_detecte(self):
        g = Graphe("AB", [("A", "B", 1), ("B", "A", -3)], oriente=True)
        _, _, cycle = bellman_ford(g, "A")
        self.assertTrue(cycle)


class TestVerifications(unittest.TestCase):
    def test_tableau_egal_heapq_sur_graphes_aleatoires(self):
        for graine in range(20):
            g = graphe_aleatoire(60, graine=graine)
            d1, _ = dijkstra_silencieux(g, "S0")
            d2, _ = dijkstra_tas(g, "S0")
            self.assertEqual(d1, d2)

    def test_force_brute_confirme_dijkstra(self):
        for g, dep in [(graphe_cours(), "A"), (graphe_ospf(), "PC"), (graphe_oriente(), "A")]:
            dist, _ = dijkstra_silencieux(g, dep)
            for arr in g.sommets:
                tous = tous_les_chemins(g, dep, arr)
                if tous:
                    self.assertEqual(tous[0][0], dist[arr], f"{dep} -> {arr}")

    def test_puissance_matrice_compte_les_chemins(self):
        g = graphe_cours()
        M2 = puissance(matrice_adjacence(g), 2)
        # chemins de longueur 2 de A vers D : A-B-D et A-C-D
        self.assertEqual(M2[0][3], 2)


if __name__ == "__main__":
    unittest.main(verbosity=2)
