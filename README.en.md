<p align="center"><img src="assets/nova-256.png" width="128" alt="Nova"></p>

<h1 align="center">Nova</h1>

<p align="center">A free, smooth and customizable Apple Music client for Windows.<br><a href="README.md">Version française</a></p>

Nova runs the real Apple Music web player (music.apple.com) inside a Windows app built on **WebView2** (the Edge engine that ships with Windows) and replaces its interface with its own. Protected playback works with no signing or developer account: all you need is your Apple Music subscription.

> Unofficial personal project, not affiliated with Apple Inc. Apple Music is a trademark of Apple Inc. Nova doesn't bypass any protection: playback goes through Apple's official web player and your own account.

## Features

- 🖼️ **A brand-new interface**: your playlists (recent or A–Z), recently played, instant search in a dropdown that keeps your current page, detailed playlist, album and artist pages (albums, singles & EPs, appears on…) with clickable artists, artwork glow, animated transitions. Apple's playback bar is kept. F7 switches to Apple's interface.
- 🖱️ **Full right-click menu**: play next, queue, library, playlists, favorites, credits, go to artist or album, copy link.
- 🌍 **French and English**: menu ⋯ → View → Langue / Language (follows Windows by default).
- 🪟 **A modern window**: no Windows title bar. Nova's top bar moves the window (double-click to maximize), with window buttons and a dark ⋯ menu.
- 🎧 **Discord Rich Presence**, on by default: "Listening to…" with the title, artist, artwork, progress bar and a "Listen on Apple Music" button.
- 🧩 **Plugins** (JS + CSS injected into the page, with full access to MusicKit) and CSS **themes**, plus a `custom.css` reloaded live.
- 🔔 Notification area icon, global shortcuts, song notifications, start with Windows.
- ⚡ **Smooth**: data cache, progressive rendering, lazy images.

## Install

**Easiest**: download the `.zip` from the latest [Release](https://github.com/Alewxxx/nova-music/releases), unzip it and run `AppleMusicLauncher.exe`. You need the [.NET 10 Desktop runtime](https://dotnet.microsoft.com/download/dotnet/10.0) (free). WebView2 is already included in Windows 11.

**From source** (needs the [.NET 10 SDK](https://dotnet.microsoft.com/download)):

```powershell
git clone https://github.com/Alewxxx/nova-music.git
cd nova-music
dotnet run -c Release
```

## Shortcuts

| Key | Action |
|---|---|
| Ctrl+K or / | search |
| Esc / mouse back button | previous page |
| Space | play / pause |
| F7 | switch between Nova and Apple's interface |
| F9 | Focus view (now playing screen) |
| F10 | classic menu bar |
| F11 | full screen |
| F12 | developer tools |
| Ctrl+Shift+R | reload plugins and themes |
| Ctrl+Alt+P / → / ← / Home | play-pause / next / previous / show (global, configurable) |

## Discord Rich Presence

It works **out of the box**: if Discord is open, your profile shows what you're listening to. It clears when paused and when Nova closes. Turn it off in **⋯ → Features → Discord Rich Presence**, or use your own Discord application (different displayed name) in **⋯ → Features → Custom Discord application**.

## Plugins, themes, custom icon

Your files live in `%APPDATA%\Apple Music Launcher\` (⋯ → Nova → Open data folder): `settings.json`, `custom.css`, `themes/`, `plugins/`, `launcher.log`.

A plugin is a folder with a `manifest.json` plus an optional `renderer.js` (runs in the page, gets the `launcher` API: `whenMusicKit()`, `nowPlaying()`, `on()`, `emit()`, `lang()`…) and an optional `style.css`. See the [French README](README.md#créer-un-plugin) for the full API, and `plugins/nova` for a complete example.

To use any image as the app icon: `powershell -ExecutionPolicy Bypass -File tools\make-custom-icon.ps1 -Image C:\path\image.jpg`, then rebuild. The icon stays on your PC.

## Versions

See [CHANGELOG.md](CHANGELOG.md) and the [Releases](https://github.com/Alewxxx/nova-music/releases). The installed version is shown in the ⋯ menu.
