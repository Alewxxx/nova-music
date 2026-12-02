# Historique des versions

## v0.5.0 — 2 décembre 2026

**Menu clic droit**, comme dans Apple Music :
- Sur un titre : Lecture, Lire ensuite, Lire plus tard, Ajouter à la bibliothèque, Ajouter à une playlist (liste de tes playlists), Ajouter aux favoris / Retirer des favoris, Crédits, Aller à l'artiste, Aller à l'album, Copier le lien.
- Sur un album ou une playlist : Lecture, Aléatoire, Lire ensuite, Lire plus tard, Ajouter à la bibliothèque, Aller à l'artiste, Copier le lien.
- Sur un artiste : Lecture, Aléatoire, Copier le lien.
- Fonctionne partout : listes de titres, cartes, meilleur résultat et panneau de recherche.

**Crédits** : un panneau affiche qui a interprété, écrit, composé et produit le titre, avec le rôle de chacun.

Le menu du navigateur (Retour, Recharger…) n'apparaît plus dans Nova, sauf dans les champs de texte.

## v0.4.2 — 2 décembre 2026

Correctif pour la connexion à Apple Music (« Authorization failed »).
- Si le moteur web de Nova s'arrête (souvent après une mise en veille), Nova redémarre tout seul au lieu de rester figé.
- Si Nova n'arrive plus à enregistrer ses fichiers (journal, session Apple), il le signale par une notification au lieu d'échouer sans rien dire.
- La fenêtre de connexion Apple est ouverte par Nova : au premier plan, centrée, et chaque étape est notée dans `launcher.log`.

## v0.4.1 — 30 novembre 2026

- **Version anglaise** : Nova, la Vue Focus, les menus, la zone de notification, les boîtes de dialogue et le bouton Discord. Choix dans ⋯ → Affichage → Langue / Language (Comme Windows, Français, English). Le changement est immédiat, sans redémarrer.
- Barre du haut : « nova » sans le point vert, aligné avec les onglets et la flèche (il était 3 px trop bas).
- La flèche retour garde toujours sa place (grisée sans page précédente), donc rien ne bouge en haut à gauche.
- Retrait d'une entrée de menu orpheline (« Personnaliser l'interface… »).
- README en anglais.

## v0.4.0 — 30 novembre 2026

**Page artiste**
- Toutes les sorties classées par type : Albums, Singles et EP, Live, Compilations.
- Nouvelle section « Apparaît sur » (featurings, sorties d'autres artistes), plus les playlists de l'artiste et les artistes similaires.
- « Dernière sortie » mise en avant, avec son type et sa date de sortie, à côté des titres populaires.
- Bouton « Tout voir » sur chaque section, qui ouvre la liste complète chargée page par page.
- Les cartes indiquent le type et l'année (« Single · 2024 », « EP · 2023 »), et les noms n'ont plus « - Single » / « - EP ».

## v0.3.0 — 30 novembre 2026

**Recherche**
- Les résultats s'affichent dans un panneau sous la barre de recherche, sans quitter la page en cours : meilleurs résultats, titres, artistes, albums, playlists et tes propres playlists.
- Navigation au clavier dans le panneau : ↑ et ↓ pour choisir, Entrée pour ouvrir, Échap pour fermer.
- Nouvelle page « tous les résultats » : filtres (Tout, Titres, Artistes, Albums, Playlists, Ma bibliothèque), carte « Meilleur résultat », rangées qui défilent horizontalement.

**Pages album, playlist et titres**
- Album : type (Album, Single, EP, Compilation), artiste cliquable, année, genre, date de sortie complète, label et copyright, numéros de piste.
- Playlist : créateur et date de mise à jour.
- Partout, l'artiste et l'album d'un titre sont cliquables. Quand un titre a plusieurs artistes, un petit menu permet de choisir.
- Badge « E » sur les titres explicites.

**Le reste**
- Images : chargement plus rapide et plus fiable (tailles standard mises en cache, priorité aux images visibles).
- Discord Rich Presence activée par défaut, sans rien à créer.
- Icône perso possible avec `tools/make-custom-icon.ps1` (gardée hors du dépôt).
- Aperçu hors ligne de l'interface pour développer : `tools/preview`.
- Numéro de version dans le menu ⋯.

## v0.2.0 — 29 novembre 2026

Première version publique.
- Interface Nova : playlists, écoutés récemment, recherche, pages playlist, album et artiste. La barre de lecture d'Apple est conservée.
- Fenêtre moderne sans barre de titre Windows, menus sombres.
- Discord Rich Presence (avec son propre ID d'application).
- Plugins, thèmes, `custom.css`, zone de notification, raccourcis globaux, notifications de morceau.
