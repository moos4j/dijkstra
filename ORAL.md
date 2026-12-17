# Oral de mathématiques — L'algorithme de Dijkstra

**Durée : 15 minutes, 3 personnes (≈ 5 min chacune).**
Le chronomètre intégré à la page (bouton **⏱ Chrono oral** dans le menu) découpe les 15 minutes entre les trois. Mettez vos prénoms dans « Réglages » et utilisez ⏭ pour passer la parole.

> Fil rouge : *« Comment un GPS, ou un routeur de votre réseau, trouve-t-il le chemin le plus court ? »*
> On répond en trois temps : **la théorie** → **la démonstration** → **la preuve par le code**.

---

## Avant l'oral (check-list)

- [ ] Ouvrir `index.html` dans le navigateur (double-clic, pas besoin de serveur).
- [ ] Ouvrir un terminal dans le dossier du projet et tester `python dijkstra.py --demo cours`.
- [ ] Lancer une fois les tests : `python -m unittest -v test_dijkstra` (12 tests OK).
- [ ] Zoomer la page (Ctrl + « + ») pour que le jury voie bien sur le vidéoprojecteur.
- [ ] Agrandir la police du terminal.
- [ ] **Sans internet ?** Tout marche sauf le **fond de carte** de la partie 4 (les points et le calcul restent visibles sur fond gris). Le labo, le benchmark et Python fonctionnent hors ligne.
- [ ] Répéter au moins une fois avec le chrono.

---

## Personne 1 — La théorie (0:00 → 5:00)

| Temps | Quoi dire | Quoi montrer |
|---|---|---|
| 0:00 | Accroche : « Votre box internet doit envoyer un paquet vers un serveur. Il y a des dizaines de routes possibles : laquelle prendre ? » Présentation du groupe et du plan. | Page d'accueil |
| 0:45 | Vocabulaire : graphe, sommets, arêtes, **poids**, chemin, longueur d'un chemin. Graphe orienté ou non. | Section **1. Cours** |
| 1:45 | Applications : OSPF (réseau, lien avec SISR), GPS, jeux vidéo. | Les 4 cartes « Où on le retrouve » |
| 2:15 | Le principe en une phrase, puis les 5 étapes. | Liste numérotée |
| 3:00 | **L'exemple fait à la main** : dérouler le tableau ligne par ligne. Insister : on choisit toujours le sommet **non marqué** de plus petite distance ; un sommet marqué ne bouge plus. | Tableau de l'exemple |
| 4:15 | Le pseudo-code et l'idée de la preuve (les poids positifs sont indispensables). Transition : « Maintenant, voyons-le fonctionner. » | Section **2. Algorithme** |

---

## Personne 2 — La démonstration (5:00 → 10:00)

| Temps | Quoi dire | Quoi montrer |
|---|---|---|
| 5:00 | « Voici le même graphe que l'exemple, dans notre application. » | **3. Labo**, graphe « Exemple du cours » |
| 5:15 | Cliquer **Suivant ▶** étape par étape (ou flèche → du clavier). Montrer que le **tableau (copie)** se remplit exactement comme celui fait à la main. Les couleurs : orange = courant, vert = marqué. | Bouton Suivant + onglet 📝 Tableau |
| 6:30 | **Faire participer le jury** : cocher 🎓 *Mode exercice*, recommencer, et demander au jury quel sommet sera choisi (ils cliquent ou disent, vous cliquez). | Mode exercice + score |
| 7:15 | Graphe « Réseau d'entreprise — OSPF » : départ PC, arrivée Serveur, ⏭ Fin. « C'est exactement ce que fait un routeur OSPF. » Résultat : 11 ms. | Liste « Graphe » |
| 7:45 | Montrer qu'on peut **dessiner son propre graphe** (mode ⚪ Sommet, ➖ Arête), ou déplacer un sommet. | Barre d'outils |
| 8:15 | **Carte de Pau** : Gare SNCF → Stade du Hameau, ⏭ Fin, cocher ⚖️ *Comparer*. Le chemin le moins d'étapes (bleu pointillé, 4 tronçons, 4 589 m) est **plus long** que celui de Dijkstra (5 tronçons, 3 541 m) : « il faut tenir compte des poids ». | **4. Carte** |
| 9:00 | Onglet France : Pau → Lille (880 km). Bouton ▶▶ Auto pour voir l'algorithme « s'étendre » depuis Pau comme une tache d'huile. | Onglet 🇫🇷 France |
| 9:30 | Lien avec le cours de maths : onglet 🔢 **Matrices** du labo. Matrice des poids, matrice d'adjacence, et M² : « le coefficient (A, D) de M² vaut 2 : il y a 2 chemins de longueur 2 de A à D (A-B-D et A-C-D) ». | Labo → onglet Matrices, curseur k |

---

## Personne 3 — Le code, les limites, la conclusion (10:00 → 15:00)

| Temps | Quoi dire | Quoi montrer |
|---|---|---|
| 10:00 | « On a aussi programmé l'algorithme en Python, sans bibliothèque. » Montrer rapidement la fonction `dijkstra_tableau` dans `dijkstra.py` (les 3 parties : initialisation, choix du minimum, mise à jour des voisins). | Fichier `dijkstra.py` |
| 10:45 | Lancer `python dijkstra.py --demo cours` : **le même tableau** que sur la copie, puis **3 vérifications** : version heapq, **force brute** (on teste tous les chemins possibles), Bellman-Ford. | Terminal |
| 11:30 | `python dijkstra.py --depart Pau --arrivee Lille` : 880 km, comme sur la page. | Terminal |
| 12:00 | **Complexité** : version tableau O(n²) contre file de priorité O((n+m) log n). Lancer le benchmark de la page : quand n double, le temps « tableau » est multiplié par ≈ 4. Sur 8 000 sommets, la version tas est des dizaines de fois plus rapide. | **5. Complexité** → ▶ Lancer |
| 13:00 | **La limite** : poids négatifs. Bouton « Voir le piège dans le labo » : Dijkstra trouve 4, Bellman-Ford trouve 3. Explication : A est marqué trop tôt, Dijkstra ne revient jamais en arrière. (Option : `python dijkstra.py --demo negatif`.) | **6. Limites** |
| 14:00 | Autres algorithmes : BFS, Bellman-Ford (RIP), A* (GPS), Floyd-Warshall. | Cartes de la partie 6 |
| 14:30 | **Conclusion** : un algorithme de 1959, simple (un tableau et une règle), prouvé optimal, encore au cœur d'Internet et des GPS. Merci, place aux questions. | — |

---

## Questions probables du jury (et réponses)

**Pourquoi Dijkstra ne marche-t-il pas avec des poids négatifs ?**
Quand on marque un sommet, on suppose qu'aucun chemin passant par un sommet plus « loin » ne peut être plus court, car on ne peut qu'ajouter des poids positifs. Avec un poids négatif, un détour peut faire *baisser* la distance après coup, mais le sommet est déjà marqué : l'algorithme ne le corrige pas. → Démo du piège (S, A, B, T).

**Et si le graphe a un cycle de poids négatif ?**
Il n'y a plus de plus court chemin (on peut tourner dans le cycle indéfiniment pour diminuer la longueur). Bellman-Ford le détecte : après n − 1 tours, s'il peut encore améliorer une distance, il y a un cycle négatif.

**Quelle est la complexité ?**
O(n²) avec un tableau (on cherche le minimum parmi n sommets, n fois). O((n + m) log n) avec un tas binaire (`heapq`). Le benchmark le montre.

**Comment être sûr que le programme ne se trompe pas ?**
Trois vérifications indépendantes dans le script (heapq, force brute sur tous les chemins, Bellman-Ford) et 12 tests automatiques (`test_dijkstra.py`), dont 20 graphes aléatoires où les deux versions doivent donner les mêmes distances.

**Quel lien avec les matrices ?**
Un graphe se code par sa matrice d'adjacence M. Le coefficient (i, j) de Mᵏ compte les chemins de longueur k de i vers j. La matrice des poids W est la donnée d'entrée de Dijkstra (et de Floyd-Warshall).

**Dijkstra donne-t-il le chemin vers un seul sommet ?**
Non : si on ne s'arrête pas à l'arrivée, il donne les plus courts chemins depuis le départ vers **tous** les sommets (l'arbre des plus courts chemins). On peut s'arrêter dès que l'arrivée est marquée.

**Que se passe-t-il en cas d'égalité de distance ?**
On peut choisir n'importe lequel des sommets à égalité : le résultat final (la distance) est le même. Le programme prend le premier dans l'ordre.

**Quelle différence avec A\* ?**
A* ajoute une estimation de la distance restante (par exemple à vol d'oiseau) pour explorer d'abord les sommets « dans la bonne direction ». Il trouve le même résultat en visitant moins de sommets. Sur la carte de France, Dijkstra marque 22 villes sur 24 pour aller de Pau à Lille : A* en visiterait beaucoup moins.

**Où est utilisé Dijkstra en réseau ?**
OSPF (protocole à état de liens) : chaque routeur connaît la carte du réseau et calcule avec Dijkstra l'arbre des plus courts chemins. RIP, lui, est basé sur Bellman-Ford.

**Pourquoi la distance est « à vol d'oiseau » sur la carte ?**
Simplification : on calcule le poids avec la formule de haversine (distance sur la sphère terrestre). Avec les vraies distances routières, l'algorithme serait identique, seules les données changeraient.
