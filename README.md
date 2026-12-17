# 🧭 Dijkstra interactif — projet de mathématiques BTS SIO

Comprendre, voir et programmer l'algorithme de Dijkstra (plus court chemin dans un graphe pondéré).

## Lancer

- **Site** : ouvrir `index.html` dans un navigateur (double-clic). Aucune installation, fonctionne hors ligne (seul le fond de carte de la partie 4 a besoin d'internet).
- **Python** (3.8+, aucune bibliothèque requise) :

```bash
python dijkstra.py
```

```bash
python dijkstra.py --demo cours
```

```bash
python -m unittest -v test_dijkstra
```

Voir `python dijkstra.py --help` pour toutes les options (`--demo`, `--depart/--arrivee`, `--matrices`, `--bench`, `--fichier`).

## Contenu

| Fichier | Rôle |
|---|---|
| `index.html` | La page : cours, labo, carte, complexité, limites |
| `js/moteur.js` | Les algorithmes (Dijkstra pas à pas, BFS, Bellman-Ford, matrices, tas binaire) |
| `js/runner.js` | Lecteur pas à pas, mode exercice, comparaison, tableaux |
| `js/labo.js` | Éditeur de graphe en SVG (graphes prédéfinis, dessin libre, matrices) |
| `js/carte.js` | Carte Leaflet (Pau, France) |
| `js/extras.js` | Benchmark de complexité en direct, chronomètre de l'oral |
| `dijkstra.py` | Script Python : tableau étape par étape, heapq, force brute, Bellman-Ford, matrices, benchmark |
| `test_dijkstra.py` | 12 tests automatiques |
| `ORAL.md` | Plan minuté de l'oral à 3, questions probables du jury |
| `vendor/leaflet/` | Bibliothèque Leaflet 1.9.4 en local (licence BSD-2) |

## Fonctionnalités de la page

- **Labo** : 5 graphes prêts (exemple du cours, réseau OSPF, graphe orienté, piège du poids négatif, vide), dessin libre (ajout / suppression / déplacement de sommets et d'arêtes, modification des poids), graphe orienté ou non.
- **Pas à pas** avec explication de chaque calcul, mode automatique, raccourcis clavier ← →.
- **Tableau « copie »** qui se remplit comme sur une copie d'examen.
- **Mode exercice** : on clique sur le sommet que l'on pense choisi, avec un score.
- **Comparaison** avec BFS (moins d'arêtes) et Bellman-Ford (poids négatifs).
- **Matrices** : matrice des poids, matrice d'adjacence et ses puissances Mᵏ.
- **Carte** de Pau et de France, ajout de points par clic.
- **Benchmark** O(n²) vs O(m log n) avec graphique.
- **Export** d'un graphe dessiné vers le script Python.
- **Chronomètre** de l'oral réparti entre 3 personnes.
