<p align="center"><img src="assets/nova-256.png" width="128" alt="Nova"></p>

<h1 align="center">Nova</h1>

<p align="center">Un client Apple Music pour Windows, gratuit, fluide et modulable.<br><a href="README.en.md">English version</a></p>

Nova affiche le vrai lecteur Apple Music (music.apple.com) dans une appli Windows basée sur **WebView2**, le moteur d'Edge intégré à Windows, et remplace son interface par la sienne. La lecture protégée marche sans signature ni compte développeur : il te faut juste ton abonnement Apple Music.

> Projet personnel **non officiel**, sans lien avec Apple Inc. Apple Music est une marque d'Apple Inc. Nova ne contourne aucune protection : la lecture passe par le lecteur web officiel d'Apple et ton propre compte.

## Fonctionnalités

- 🖼️ **Une interface entièrement nouvelle** : tes playlists (tri récent ou A-Z), écoutés récemment, recherche instantanée dans un panneau (sans quitter la page en cours), pages playlist, album et artiste détaillées avec artistes cliquables, lueur tirée de la pochette, transitions animées. La barre de lecture d'Apple est conservée. F7 bascule vers l'interface d'Apple.
- 🖱️ **Clic droit complet** : lire ensuite, file d'attente, bibliothèque, playlists, favoris, crédits, aller à l'artiste ou à l'album, copier le lien.
- 🌍 **Français et anglais** : menu ⋯ → Affichage → Langue / Language (suit Windows par défaut).
- 🪟 **Une fenêtre moderne** : sans barre de titre Windows. La barre du haut de Nova sert à déplacer la fenêtre (double-clic pour agrandir), avec les boutons de fenêtre et un menu sombre ⋯.
- 🎧 **Discord Rich Presence**, activée par défaut : « Écoute… » avec le titre, l'artiste, la pochette, une barre de progression et un bouton « Écouter sur Apple Music ».
- 🧩 **Plugins** (JS + CSS injectés dans la page, avec accès complet à l'API MusicKit) et **thèmes** CSS, avec un `custom.css` rechargé en direct.
- 🔔 Une icône dans la zone de notification, des raccourcis globaux, des notifications de morceau, le lancement au démarrage de Windows.
- ⚡ **Fluide** : cache des données, rendu progressif, chargement différé des images, lignes hors écran non rendues.
- 🛡️ **Robuste** : navigation limitée à apple.com, rechargement automatique si la page plante, réglages sauvegardés de façon atomique, journal `launcher.log`.

## Installation

**Le plus simple** : télécharge le `.zip` de la dernière [Release](https://github.com/Alewxxx/nova-music/releases), décompresse-le et lance `AppleMusicLauncher.exe`. Il faut le [runtime .NET 10 Desktop](https://dotnet.microsoft.com/download/dotnet/10.0) (gratuit). Le moteur WebView2 est déjà présent sur Windows 11.

**Depuis le code** : il faut le [SDK .NET 10](https://dotnet.microsoft.com/download), gratuit.

```powershell
git clone https://github.com/Alewxxx/nova-music.git
cd nova-music
dotnet run -c Release
```

Tu peux aussi compiler avec `dotnet build -c Release`, puis lancer `bin\Release\net10.0-windows\AppleMusicLauncher.exe`.

## Raccourcis

| Touche | Action |
|---|---|
| Ctrl+K ou / | rechercher |
| Échap / bouton retour de la souris | page précédente |
| Espace | lecture / pause |
| F7 | basculer entre Nova et l'interface d'Apple |
| F9 | Vue Focus (écran « en cours de lecture ») |
| F10 | barre de menus classique |
| F11 | plein écran |
| F12 | outils de développement |
| Ctrl+Maj+R | recharger plugins et thèmes |
| Ctrl+Alt+P / → / ← / Début | lecture-pause / suivant / précédent / afficher (global, modifiable) |

## Discord Rich Presence

Elle marche **toute seule** : si Discord est ouvert, ton profil affiche ce que tu écoutes (titre, artiste, pochette, progression, bouton « Écouter sur Apple Music »). L'activité s'efface en pause et quand Nova est fermé.

- Pour la couper : **⋯ → Fonctions → Discord Rich Presence**.
- Pour utiliser ta propre application Discord (autre nom affiché) : crée-la sur [discord.com/developers/applications](https://discord.com/developers/applications), puis colle son **Application ID** dans **⋯ → Fonctions → Application Discord perso**.

## Icône perso

Tu peux remplacer l'icône de Nova par n'importe quelle image sur fond blanc :

```powershell
powershell -ExecutionPolicy Bypass -File tools\make-custom-icon.ps1 -Image C:\chemin\image.jpg
dotnet build -c Release
```

Le script détoure l'image et la pose sur le fond Nova. En petite taille, il garde le haut de l'image pour qu'elle reste lisible. Le fichier `assets/custom.ico` reste sur ton PC : il n'est pas envoyé sur GitHub.

## Versions

L'historique est dans [CHANGELOG.md](CHANGELOG.md), et chaque version est publiée dans les [Releases](https://github.com/Alewxxx/nova-music/releases). La version installée est affichée dans le menu **⋯**.

## Où sont mes fichiers ?

Ils sont dans `%APPDATA%\Apple Music Launcher\` (menu **⋯ → Nova → Ouvrir le dossier de données**) :

| Fichier / dossier | Rôle |
|---|---|
| `settings.json` | réglages (fenêtre, thème, plugins, raccourcis dans `hotkeys`, ID Discord) |
| `custom.css` | tes retouches CSS, appliquées en dernier et rechargées en direct |
| `themes/` | tes thèmes perso (`.css`) |
| `plugins/` | tes plugins perso (prioritaires sur les plugins intégrés de même id) |
| `launcher.log` | journal : erreurs de la page, de lecture, de réseau et de Discord |

## Créer un plugin

Crée `plugins/mon-plugin/` dans le dossier de données :

```json
{
  "id": "mon-plugin",
  "name": "Mon plugin",
  "description": "Ce que fait mon plugin",
  "renderer": "renderer.js",
  "style": "style.css",
  "enabledByDefault": true
}
```

`renderer.js` et `style.css` sont optionnels. **Ctrl+Maj+R** le charge, puis il apparaît dans le menu **Plugins**.

```js
// renderer.js : exécuté dans la page, avec l'API MusicKit d'Apple
launcher.whenMusicKit().then((mk) => {
  launcher.on('now-playing', (info) => console.log(info?.title));
  launcher.emit('launcher:notify', { title: 'Salut', body: 'depuis mon plugin' });
});
```

| `launcher.…` | |
|---|---|
| `whenMusicKit()` | promesse de l'instance MusicKit (lecture, file d'attente, recherche, bibliothèque…) |
| `getMusicKit()` | l'instance tout de suite, ou `null` |
| `nowPlaying()` | `{ id, title, artist, album, artwork, artworkSmall, duration, position, isPlaying, volume, url }` ou `null` |
| `on(event, fn)` / `emit(event, data)` | événements entre la page et le launcher |
| `log(...)` | log préfixé par l'id du plugin |

Événements fournis :
- `musickit:ready` : le lecteur est prêt ;
- `now-playing` : changement de morceau, de lecture/pause, ou saut dans le morceau ;
- `window:state` (`{ maximized, fullscreen }`) : état de la fenêtre.

Le launcher comprend aussi :
- `launcher:notify` (`{ title, body }`) : notification Windows ;
- `launcher:start-url` : page ouverte au prochain lancement ;
- `window:integrated` (`true`/`false`) : la page fournit sa propre barre de titre (zones `app-region: drag`) ;
- `window:minimize` / `window:maximize` / `window:close` / `window:menu` : commandes de la fenêtre.

## Créer un thème

Un thème est un fichier `themes/mon-theme.css`, qui retouche les variables de l'interface d'Apple :

```css
/* name: Mon thème */
:root:root {
  --pageBG: #101418;
  --keyColor: #2fd27a;
}
```

## Structure du code

```
src/Program.cs       démarrage, instance unique
src/MainForm.cs      fenêtre, WebView2, sécurité, menu, zone de notification, raccourcis
src/WindowChrome.cs  fenêtre sans barre Windows, barre de titre de secours, menus sombres
src/DiscordRpc.cs    Discord Rich Presence (canal local, sans dépendance)
src/Plugins.cs       découverte des plugins
src/Themes.cs        thèmes + custom.css (rechargement à chaud)
src/Settings.cs      réglages JSON
src/Hotkeys.cs       raccourcis globaux
src/InputDialog.cs   boîte de saisie
src/AppIcon.cs       icône de l'appli
src/Log.cs           journal
page/bridge.js       pont page ↔ launcher + application des styles
page/runtime.js      API `launcher` injectée dans la page
plugins/nova/        l'interface Nova
plugins/  themes/    autres plugins et thèmes intégrés
tools/make-icon.ps1         génère assets/nova.ico
tools/make-custom-icon.ps1  icône perso à partir d'une image
tools/preview/              aperçu hors ligne de Nova (fausses données)
```

Pour travailler sur l'interface sans lancer l'appli, lance `python -m http.server 5178` à la racine du projet, puis ouvre http://localhost:5178/tools/preview/. La page charge les vrais fichiers de Nova avec de fausses données.
