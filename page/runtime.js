// Injecté par le launcher dans music.apple.com, juste après bridge.js.
// Expose `window.launcher`, l'API utilisée par les plugins (renderer.js),
// et émet les événements de base : 'musickit:ready' et 'now-playing'.
(() => {
  'use strict';
  if (window.launcher) return;
  const bridge = window.__launcherBridge;
  if (!bridge) {
    console.warn('[launcher] pont IPC absent : plugins de page désactivés');
    return;
  }

  const getMusicKit = () => {
    try {
      return window.MusicKit && typeof window.MusicKit.getInstance === 'function'
        ? window.MusicKit.getInstance() || null
        : null;
    } catch {
      return null;
    }
  };

  let musicKitPromise = null;
  const whenMusicKit = () => {
    if (!musicKitPromise) {
      musicKitPromise = new Promise((resolve) => {
        let timer = null;
        const check = () => {
          const mk = getMusicKit();
          if (!mk) return;
          clearInterval(timer);
          document.removeEventListener('musickitloaded', check);
          resolve(mk);
        };
        timer = setInterval(check, 250);
        document.addEventListener('musickitloaded', check);
        check();
      });
    }
    return musicKitPromise;
  };

  const artworkUrl = (item, size) => {
    const raw = (item && (item.artworkURL || item.attributes?.artwork?.url)) || '';
    return raw ? raw.replace('{w}', size).replace('{h}', size).replace('{f}', 'jpg') : null;
  };

  const describe = (mk) => {
    const item = mk && mk.nowPlayingItem;
    if (!item) return null;
    const a = item.attributes || {};
    return {
      id: String(item.id ?? ''),
      title: item.title || a.name || '',
      artist: item.artistName || a.artistName || '',
      album: item.albumName || a.albumName || '',
      artwork: artworkUrl(item, 512),
      artworkSmall: artworkUrl(item, 128),
      duration: Number(mk.currentPlaybackDuration) || (a.durationInMillis ? a.durationInMillis / 1000 : 0),
      position: Number(mk.currentPlaybackTime) || 0,
      isPlaying: !!mk.isPlaying,
      volume: Number(mk.volume),
      url: a.url || null,
    };
  };

  // Langue de l'interface ('fr' ou 'en') : envoyée par le launcher (réglage ⋯ → Langue), mémorisée
  // pour être juste dès le chargement suivant. Par défaut : la langue du système.
  const LANG_KEY = 'launcher:lang';
  let lang = (() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'fr' || saved === 'en') return saved;
    } catch { /* stockage indisponible */ }
    return String(navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en';
  })();

  const listeners = new Map();
  bridge.on((event, data) => {
    if (event === 'launcher:lang' && (data === 'fr' || data === 'en')) {
      const changed = data !== lang;
      lang = data;
      try { localStorage.setItem(LANG_KEY, data); } catch { /* ignoré */ }
      if (!changed) return; // les plugins ne sont prévenus que d'un vrai changement
    }
    const set = listeners.get(event);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(data); } catch (err) { console.error(`[launcher] écouteur "${event}"`, err); }
    }
  });

  const emit = (event, data) => bridge.emit(String(event), data === undefined ? null : data);
  const on = (event, fn) => {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(fn);
    return () => listeners.get(event)?.delete(fn);
  };

  const api = {
    emit,
    on,
    whenMusicKit,
    getMusicKit,
    lang: () => lang,
    nowPlaying: () => describe(getMusicKit()),
    scope: (id) => Object.freeze({ ...api, id, log: (...args) => console.log(`[${id}]`, ...args) }),
  };
  Object.defineProperty(window, 'launcher', { value: Object.freeze(api) });

  // Événements de base, disponibles pour tous les plugins (côté page ET côté main).
  whenMusicKit().then((mk) => {
    emit('musickit:ready', null);
    let lastKey = '';
    let ref = null; // dernière position annoncée, pour repérer un saut dans le morceau
    const send = (info) => {
      emit('now-playing', info);
      ref = info ? { pos: info.position, t: performance.now(), playing: info.isPlaying } : null;
    };
    const push = () => {
      const info = describe(mk);
      const key = info ? `${info.id}|${info.isPlaying}` : '';
      if (key === lastKey) return;
      lastKey = key;
      send(info);
    };
    mk.addEventListener('nowPlayingItemDidChange', push);
    mk.addEventListener('playbackStateDidChange', push);
    // Avance / retour dans le morceau : on renvoie la position (calcul léger, pas d'envoi sinon).
    mk.addEventListener('playbackTimeDidChange', () => {
      if (!ref || !ref.playing) return;
      const expected = ref.pos + (performance.now() - ref.t) / 1000;
      if (Math.abs((Number(mk.currentPlaybackTime) || 0) - expected) > 3) send(describe(mk));
    });
    push();

    // Diagnostic : erreurs de lecture / DRM remontées dans le terminal du launcher.
    const flat = (e) => {
      const out = {};
      for (const k of ['name', 'message', 'errorCode', 'reason', 'description', 'status', 'type']) {
        const v = e?.[k] ?? e?.error?.[k] ?? e?.data?.[k];
        if (v !== undefined && v !== null) out[k] = String(v);
      }
      if (!Object.keys(out).length) { try { out.raw = JSON.stringify(e).slice(0, 500); } catch { out.raw = String(e); } }
      return out;
    };
    for (const type of ['mediaPlaybackError', 'drmUnsupported']) {
      mk.addEventListener(type, (e) => emit('launcher:diag', { type, ...flat(e) }));
    }
    const auth = () => emit('launcher:diag', { type: 'auth', isAuthorized: String(!!mk.isAuthorized) });
    mk.addEventListener('authorizationStatusDidChange', auth);
    auth();
  });
})();
