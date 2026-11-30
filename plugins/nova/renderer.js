// Nova — une interface Apple Music entièrement nouvelle, construite sur l'API MusicKit d'Apple.
// Seule la barre de lecture d'Apple (en bas) est conservée.
//   Ctrl+K ou /  : rechercher        Échap : retour        Espace : lecture / pause
//   F7           : basculer vers l'interface d'Apple (et revenir)
// Fluidité : données mises en cache, rendu progressif, images différées, lignes hors écran non rendues.

const OFF_KEY = 'nova:off';
const SORT_KEY = 'nova:sort';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------ activation (le plus tôt possible)
const readOff = () => { try { return localStorage.getItem(OFF_KEY) === '1'; } catch { return false; } };
const setActive = (on) => {
  document.documentElement.classList.toggle('nx-on', on);
  try { if (on) localStorage.removeItem(OFF_KEY); else localStorage.setItem(OFF_KEY, '1'); } catch { /* ignoré */ }
  launcher.emit('window:integrated', on); // Nova actif = sa barre du haut sert de barre de fenêtre
};
launcher.emit('window:integrated', !readOff());
const whenRoot = (fn) => {
  if (document.documentElement) { fn(); return; }
  const obs = new MutationObserver(() => {
    if (!document.documentElement) return;
    obs.disconnect();
    fn();
  });
  obs.observe(document, { childList: true });
};
whenRoot(() => { if (!readOff()) document.documentElement.classList.add('nx-on'); });

// ------------------------------------------------------------------ petits outils
const h = (tag, props, ...kids) => {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k in el) el[k] = v;
      else el.setAttribute(k, v);
    }
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
  return el;
};

const ICONS = {
  play: 'M8 5v14l11-7z',
  shuffle: 'M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z',
  back: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z',
  search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  focus: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0-5C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16z',
  more: 'M6 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  minimize: 'M5 11.25h14v1.5H5z',
  maximize: 'M6 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm.5 1.5v11h11v-11z',
  restore: 'M8 4h11a1 1 0 0 1 1 1v11h-1.5V5.5H8zM5 8h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zm.5 1.5v9h9v-9z',
  close: 'M6.4 5.3 12 10.9l5.6-5.6 1.1 1.1-5.6 5.6 5.6 5.6-1.1 1.1-5.6-5.6-5.6 5.6-1.1-1.1 5.6-5.6-5.6-5.6z',
};
const icon = (name) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
};

const fmtTime = (ms) => {
  const s = Math.round((ms || 0) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const fmtTotal = (ms) => {
  const m = Math.round((ms || 0) / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`;
};
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const stripTags = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const artUrl = (artwork, px) => {
  const url = artwork && artwork.url;
  if (!url) return null;
  const size = Math.round(px * Math.min(2, window.devicePixelRatio || 1));
  return url.replace('{w}', size).replace('{h}', size).replace('{c}', 'bb').replace('{f}', 'jpg');
};
const hue = (str) => {
  let x = 7;
  for (const ch of String(str || '')) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return x % 360;
};
// eager : grande pochette visible tout de suite (chargée en priorité) ; sinon chargement différé.
// Chaque image apparaît en fondu une fois chargée.
const artBox = (artwork, name, px, extra = '', eager = false) => {
  const src = artUrl(artwork, px);
  if (src) {
    const img = h('img', {
      src, alt: '', decoding: 'async', loading: eager ? 'eager' : 'lazy',
      onload: (e) => e.target.classList.add('ld'),
      onerror: (e) => e.target.classList.add('ld'),
    });
    if (eager) img.fetchPriority = 'high';
    return h('div', { class: `nx-art ${extra}` }, img);
  }
  return h('div', { class: `nx-art nx-art--ph ${extra}`, style: `--h:${hue(name)}` },
    h('span', { textContent: (String(name || '?').trim().charAt(0) || '?').toUpperCase() }));
};
const mosaic = (artworks, px) => h('div', { class: 'nx-art nx-art--mosaic' },
  artworks.slice(0, 4).map((a) => h('img', { src: artUrl(a, px / 2), alt: '', decoding: 'async', class: 'ld' })));

let toastTimer = null;
const toastEl = h('div', { id: 'nx-toast' });
const toast = (text) => {
  toastEl.textContent = text;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2600);
};
const diag = (type, extra) => launcher.emit('launcher:diag', { type: `nova:${type}`, ...extra });

// ------------------------------------------------------------------ données (API Apple Music, avec cache)
let mk = null;
const cache = new Map();
const api = async (path, params, ttl = 5 * 60 * 1000) => {
  const key = path + (params ? JSON.stringify(params) : '');
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < ttl) return hit.v;
  const v = (await mk.api.music(path, params)).data;
  cache.set(key, { t: Date.now(), v });
  return v;
};
const sf = () => mk.storefrontId || 'fr';

// Suit la pagination ("next") ; onPage reçoit la liste cumulée au fil de l'eau (rendu progressif).
const nextPage = (next, extra) => {
  const [path, query] = next.split('?');
  return api(path, { ...Object.fromEntries(new URLSearchParams(query || '')), ...extra });
};
const paged = async (first, pageParams, max, onPage) => {
  let res = first;
  let items = [...(res.data || [])];
  onPage?.(items);
  while (res.next && items.length < max) {
    res = await nextPage(res.next, pageParams);
    items = items.concat(res.data || []);
    onPage?.(items);
  }
  return items;
};

let libraryPlaylistsCache = null;
const libraryPlaylists = async () => {
  if (libraryPlaylistsCache) return libraryPlaylistsCache;
  const first = await api('/v1/me/library/playlists', { limit: 100 });
  libraryPlaylistsCache = await paged(first, { limit: 100 }, 2000);
  return libraryPlaylistsCache;
};

// Charge une playlist / un album : { meta, tracks } (les morceaux arrivent page par page via onPage).
const loadCollection = async (type, id, onPage) => {
  const max = 5000;
  if (type === 'library-playlists' || type === 'library-albums') {
    const base = type === 'library-playlists' ? 'playlists' : 'albums';
    const metaP = api(`/v1/me/library/${base}/${id}`).then((r) => r.data?.[0]).catch(() => null);
    let tracks = [];
    try {
      const first = await api(`/v1/me/library/${base}/${id}/tracks`, { limit: 100 });
      tracks = await paged(first, { limit: 100 }, max, onPage);
    } catch (e) {
      const code = [e?.status, e?.errorCode, e?.message].join(' ');
      if (!/404|NOT_FOUND|not found/i.test(code)) throw e; // 404 = playlist vide
      onPage?.([]);
    }
    return { meta: await metaP, tracks };
  }
  const base = type === 'albums' ? 'albums' : 'playlists';
  const res = await api(`/v1/catalog/${sf()}/${base}/${id}`);
  const meta = res.data?.[0];
  const rel = meta?.relationships?.tracks || { data: [] };
  const tracks = await paged(rel, { limit: 100 }, max, onPage);
  return { meta, tracks };
};

// ------------------------------------------------------------------ lecture
const playWith = async (attempts, shuffle = false) => {
  let lastError = null;
  try { mk.shuffleMode = shuffle ? 1 : 0; } catch { /* ancienne version de MusicKit */ }
  for (const attempt of attempts) {
    try {
      const opts = typeof attempt === 'function' ? await attempt() : attempt;
      if (!opts) continue;
      await mk.setQueue(opts);
      await mk.play();
      return true;
    } catch (e) {
      lastError = e;
    }
  }
  toast('Lecture impossible');
  diag('play', { error: String(lastError?.message || lastError) });
  return false;
};

const playItem = (it, shuffle = false) => {
  const t = it.type;
  if (t === 'songs' || t === 'library-songs') return playWith([{ song: it.id }]);
  if (t === 'stations') return playWith([{ station: it.id }]);
  if (t === 'artists') {
    return playWith([async () => {
      const r = await api(`/v1/catalog/${sf()}/artists/${it.id}`, { views: 'top-songs' });
      return { songs: (r.data?.[0]?.views?.['top-songs']?.data || []).map((s) => s.id) };
    }], shuffle);
  }
  const kind = t.includes('album') ? 'album' : 'playlist';
  return playWith([
    { [kind]: it.id },
    async () => ({ songs: (await loadCollection(t, it.id)).tracks.map((x) => x.id) }),
  ], shuffle);
};

const playingIds = () => {
  const it = mk && mk.nowPlayingItem;
  if (!it) return new Set();
  const pp = it.attributes?.playParams || {};
  return new Set([it.id, pp.id, pp.catalogId].filter(Boolean).map(String));
};

// ------------------------------------------------------------------ structure de l'interface
const main = h('main', { id: 'nx-main' });
const searchInput = h('input', {
  type: 'search', placeholder: 'Rechercher un titre, un artiste, une playlist…', spellcheck: false, autocomplete: 'off',
});
const tabs = {
  playlists: h('button', { class: 'nx-tab', textContent: 'Playlists', onclick: () => go({ name: 'playlists' }, { root: true }) }),
  recents: h('button', { class: 'nx-tab', textContent: 'Récents', onclick: () => go({ name: 'recents' }, { root: true }) }),
};
const backBtn = h('button', { class: 'nx-icon-btn nx-back', title: 'Retour (Échap)', onclick: () => back() }, icon('back'));
const maxBtn = h('button', { class: 'nx-win-btn', title: 'Agrandir', onclick: () => launcher.emit('window:maximize') }, icon('maximize'));
const app = h('div', { id: 'nx-app' },
  h('header', { id: 'nx-top' },
    h('div', { class: 'nx-top-left' },
      backBtn,
      h('div', { class: 'nx-brand' }, h('i'), 'nova'),
      h('nav', { class: 'nx-tabs' }, tabs.playlists, tabs.recents)),
    h('label', { class: 'nx-search' }, icon('search'), searchInput, h('kbd', { textContent: 'Ctrl K' })),
    h('div', { class: 'nx-top-right' },
      h('button', {
        class: 'nx-icon-btn', title: 'Vue Focus (F9)',
        onclick: () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F9' })),
      }, icon('focus')),
      h('button', { class: 'nx-pill-btn', title: "Basculer vers l'interface d'Apple (F7)", textContent: 'Apple', onclick: () => setActive(false) }),
      h('div', { class: 'nx-win' },
        h('button', { class: 'nx-win-btn', title: 'Menu', onclick: () => launcher.emit('window:menu') }, icon('more')),
        h('button', { class: 'nx-win-btn', title: 'Réduire', onclick: () => launcher.emit('window:minimize') }, icon('minimize')),
        maxBtn,
        h('button', { class: 'nx-win-btn nx-win-close', title: 'Fermer', onclick: () => launcher.emit('window:close') }, icon('close'))))),
  main,
  toastEl);

// Bouton agrandir / restaurer, mis à jour quand la fenêtre change d'état.
launcher.on('window:state', (s) => {
  const max = !!s?.maximized;
  maxBtn.replaceChildren(icon(max ? 'restore' : 'maximize'));
  maxBtn.title = max ? 'Restaurer' : 'Agrandir';
});

const appleReturn = h('button', { id: 'nx-return', textContent: '← Revenir à Nova', title: 'F7', onclick: () => setActive(true) });

// ------------------------------------------------------------------ navigation
const stack = [];
let current = null;
let token = 0;

const updateChrome = () => {
  for (const [name, btn] of Object.entries(tabs)) btn.classList.toggle('on', current?.name === name);
  backBtn.classList.toggle('on', stack.length > 0);
};

const render = (view) => {
  const my = ++token;
  const alive = () => my === token;
  const paint = () => {
    main.replaceChildren();
    main.scrollTop = 0;
    updateChrome();
    const renderer = VIEWS[view.name] || VIEWS.playlists;
    Promise.resolve(renderer(view, alive))
      .then(() => { if (alive() && view.scroll) main.scrollTop = view.scroll; })
      .catch((e) => {
        if (!alive()) return;
        main.append(h('div', { class: 'nx-empty' }, h('h2', { textContent: 'Oups, ça n\'a pas chargé' }), h('p', { textContent: String(e?.message || e) })));
        diag('view', { view: view.name, error: String(e?.message || e) });
      });
  };
  if (document.startViewTransition && !reduceMotion && document.documentElement.classList.contains('nx-on')) {
    document.startViewTransition(paint);
  } else {
    paint();
  }
};

// root : onglet principal (vide l'historique) ; replace : remplace la vue courante (ex. recherche en cours de frappe)
const go = (view, { root = false, replace = false } = {}) => {
  if (root) stack.length = 0;
  else if (current && !replace) {
    current.scroll = main.scrollTop;
    stack.push(current);
  }
  current = view;
  render(view);
};

const back = () => {
  if (!stack.length) return;
  current = stack.pop();
  render(current);
};

const open = (it) => {
  if (it.type === 'artists') go({ name: 'artist', id: it.id, seed: it });
  else if (it.type === 'stations' || it.type === 'songs' || it.type === 'library-songs') playItem(it);
  else go({ name: 'collection', type: it.type, id: it.id, seed: it });
};

// ------------------------------------------------------------------ composants
const toItem = (r) => {
  const a = r.attributes || {};
  const isArtist = r.type === 'artists';
  let sub = '';
  if (r.type.includes('playlist')) sub = a.curatorName || 'Playlist';
  else if (r.type.includes('album')) sub = [a.artistName, a.releaseDate?.slice(0, 4)].filter(Boolean).join(' · ');
  else if (r.type === 'stations') sub = 'Station';
  else if (isArtist) sub = a.genreNames?.[0] || 'Artiste';
  else sub = a.artistName || '';
  return { type: r.type, id: r.id, name: a.name || '—', sub, artwork: a.artwork, round: isArtist };
};

const card = (it) => h('div', {
  class: `nx-card${it.round ? ' nx-card--round' : ''}`, tabIndex: 0,
  onclick: () => open(it),
  onkeydown: (e) => { if (e.key === 'Enter') open(it); },
},
h('div', { class: 'nx-card-art' },
  artBox(it.artwork, it.name, 240),
  h('button', { class: 'nx-card-play', title: 'Lecture', onclick: (e) => { e.stopPropagation(); playItem(it); } }, icon('play'))),
h('div', { class: 'nx-card-title', textContent: it.name, title: it.name }),
it.sub ? h('div', { class: 'nx-card-sub', textContent: it.sub }) : null);

const skeletonCards = (n) => Array.from({ length: n }, () => h('div', { class: 'nx-card nx-skel' }, h('div', { class: 'nx-card-art' }, h('div', { class: 'nx-art' })), h('i'), h('i')));
const skeletonRows = (n) => Array.from({ length: n }, () => h('div', { class: 'nx-row nx-skel' }, h('i'), h('i'), h('i')));

const section = (title, ...content) => h('section', { class: 'nx-section' }, h('h2', { textContent: title }), ...content);

const syncPlaying = () => {
  if (!mk) return;
  const ids = playingIds();
  for (const row of main.querySelectorAll('.nx-row[data-ids]')) {
    row.classList.toggle('nx-playing', row.dataset.ids.split('|').some((x) => ids.has(x)));
  }
  app.classList.toggle('nx-paused', !mk.isPlaying);
};

// Liste de morceaux rendue au fil de l'eau ; onPlay(index) lance la lecture à partir de ce morceau.
const trackList = ({ showArt = true, showAlbum = true, onPlay }) => {
  const list = h('div', { class: `nx-tracks${showAlbum ? '' : ' nx-tracks--noalbum'}` },
    h('div', { class: 'nx-row nx-row--head' },
      h('div', { textContent: '#' }), h('div', { textContent: 'Titre' }),
      showAlbum ? h('div', { textContent: 'Album' }) : null, h('div', { textContent: 'Durée' })),
    skeletonRows(8));
  let rendered = 0;
  const append = (tracks) => {
    if (rendered === 0) list.querySelectorAll('.nx-skel').forEach((s) => s.remove());
    const frag = document.createDocumentFragment();
    for (let i = rendered; i < tracks.length; i++) {
      const t = tracks[i];
      const a = t.attributes || {};
      const pp = a.playParams || {};
      frag.append(h('div', {
        class: 'nx-row', dataset: { ids: [t.id, pp.id, pp.catalogId].filter(Boolean).join('|') },
        onclick: () => onPlay(i),
      },
      h('div', { class: 'nx-num' }, h('span', { textContent: String(i + 1) }), h('i', { class: 'nx-eq' }, h('b'), h('b'), h('b')), icon('play')),
      h('div', { class: 'nx-track' },
        showArt ? artBox(a.artwork, a.name, 48, 'nx-art--sm') : null,
        h('div', { class: 'nx-track-text' },
          h('div', { class: 'nx-track-name', textContent: a.name || '—' }),
          h('div', { class: 'nx-track-artist', textContent: a.artistName || '' }))),
      showAlbum ? h('div', { class: 'nx-track-album', textContent: a.albumName || '' }) : null,
      h('div', { class: 'nx-dur', textContent: fmtTime(a.durationInMillis) })));
    }
    rendered = tracks.length;
    list.append(frag);
    syncPlaying();
  };
  const empty = (text) => {
    list.querySelectorAll('.nx-skel').forEach((s) => s.remove());
    if (!rendered) list.append(h('div', { class: 'nx-empty nx-empty--small', textContent: text }));
  };
  return { el: list, append, empty };
};

// ------------------------------------------------------------------ vues
const signIn = () => h('div', { class: 'nx-empty nx-signin' },
  h('div', { class: 'nx-brand nx-brand--big' }, h('i'), 'nova'),
  h('h2', { textContent: 'Connecte-toi à Apple Music' }),
  h('p', { textContent: 'Pour retrouver tes playlists. La recherche marche déjà sans connexion.' }),
  h('button', { class: 'nx-btn nx-btn--primary', textContent: 'Se connecter', onclick: () => mk.authorize().catch(() => {}) }));

const VIEWS = {
  async playlists(view, alive) {
    if (!mk.isAuthorized) { main.append(signIn()); return; }
    const sortMode = (() => { try { return localStorage.getItem(SORT_KEY) || 'recent'; } catch { return 'recent'; } })();
    const sub = h('p', { class: 'nx-sub', textContent: 'Chargement…' });
    const select = h('select', {
      class: 'nx-select',
      onchange: () => { try { localStorage.setItem(SORT_KEY, select.value); } catch { /* ignoré */ } go({ name: 'playlists' }, { replace: true }); },
    },
    h('option', { value: 'recent', textContent: 'Modifiées récemment', selected: sortMode === 'recent' }),
    h('option', { value: 'az', textContent: 'De A à Z', selected: sortMode === 'az' }));
    const grid = h('div', { class: 'nx-grid' }, skeletonCards(12));
    main.append(h('header', { class: 'nx-head' }, h('div', null, h('h1', { textContent: 'Mes playlists' }), sub), select), grid);

    const items = await libraryPlaylists();
    if (!alive()) return;
    const time = (p) => Date.parse(p.attributes?.lastModifiedDate || p.attributes?.dateAdded || 0) || 0;
    const sorted = [...items].sort(sortMode === 'az'
      ? (a, b) => (a.attributes?.name || '').localeCompare(b.attributes?.name || '', 'fr', { sensitivity: 'base' })
      : (a, b) => time(b) - time(a));
    sub.textContent = plural(items.length, 'playlist');
    grid.replaceChildren(...(sorted.length ? sorted.map((p) => card(toItem(p))) : [h('div', { class: 'nx-empty nx-empty--small', textContent: 'Aucune playlist pour le moment.' })]));
  },

  async recents(view, alive) {
    if (!mk.isAuthorized) { main.append(signIn()); return; }
    const grid = h('div', { class: 'nx-grid' }, skeletonCards(12));
    main.append(h('header', { class: 'nx-head' }, h('div', null, h('h1', { textContent: 'Écouté récemment' }), h('p', { class: 'nx-sub', textContent: 'Albums, playlists et stations' }))), grid);
    const first = await api('/v1/me/recent/played', { limit: 10 }, 60 * 1000);
    const items = await paged(first, { limit: 10 }, 30);
    if (!alive()) return;
    grid.replaceChildren(...(items.length ? items.map((r) => card(toItem(r))) : [h('div', { class: 'nx-empty nx-empty--small', textContent: 'Rien d\'écouté récemment.' })]));
  },

  async collection(view, alive) {
    const seed = view.seed || {};
    const isAlbum = view.type.includes('album');
    const artHolder = h('div', { class: 'nx-hero-art' }, artBox(seed.artwork, seed.name, 320, '', true));
    const title = h('h1', { textContent: seed.name || '' });
    const kicker = h('div', { class: 'nx-kicker', textContent: isAlbum ? 'Album' : 'Playlist' });
    const desc = h('p', { class: 'nx-desc' });
    const meta = h('div', { class: 'nx-meta' });
    const hero = h('section', { class: 'nx-hero' },
      h('div', { class: 'nx-hero-bg' }),
      artHolder,
      h('div', { class: 'nx-hero-text' }, kicker, title, desc, meta,
        h('div', { class: 'nx-actions' },
          h('button', { class: 'nx-btn nx-btn--primary', onclick: () => playFrom(0, false) }, icon('play'), 'Lecture'),
          h('button', { class: 'nx-btn', onclick: () => playFrom(undefined, true) }, icon('shuffle'), 'Aléatoire'))));
    const setHeroArt = (artwork) => {
      const url = artUrl(artwork, 120);
      if (url) hero.querySelector('.nx-hero-bg').style.backgroundImage = `url("${url}")`;
    };
    setHeroArt(seed.artwork);

    let tracks = [];
    const kind = isAlbum ? 'album' : 'playlist';
    const playFrom = (index, shuffle) => playWith([
      { [kind]: view.id, startWith: index },
      () => (tracks.length ? { songs: tracks.map((t) => t.id), startWith: index } : null),
    ], shuffle);
    const list = trackList({ showArt: !isAlbum, showAlbum: !isAlbum, onPlay: (i) => playFrom(i, false) });
    main.append(hero, list.el);

    const { meta: m, tracks: all } = await loadCollection(view.type, view.id, (items) => {
      if (!alive()) return;
      tracks = items;
      list.append(items);
    });
    if (!alive()) return;
    tracks = all;
    if (!all.length) list.empty(isAlbum ? 'Cet album est vide.' : 'Cette playlist est vide.');

    const a = m?.attributes || {};
    if (a.name) title.textContent = a.name;
    if (isAlbum) kicker.textContent = ['Album', a.artistName, a.releaseDate?.slice(0, 4)].filter(Boolean).join(' · ');
    else kicker.textContent = ['Playlist', a.curatorName].filter(Boolean).join(' · ');
    desc.textContent = stripTags(a.description?.short || a.description?.standard || a.editorialNotes?.short || '');
    const total = all.reduce((s, t) => s + (t.attributes?.durationInMillis || 0), 0);
    meta.textContent = all.length ? `${plural(all.length, 'titre')} · ${fmtTotal(total)}` : '';

    const artwork = a.artwork || seed.artwork;
    if (artwork) {
      if (!seed.artwork) artHolder.replaceChildren(artBox(artwork, a.name, 320, '', true));
      setHeroArt(artwork);
    } else {
      // Pas de pochette (playlist perso) : mosaïque des 4 premières pochettes différentes.
      const seen = new Set();
      const arts = [];
      for (const t of all) {
        const aw = t.attributes?.artwork;
        if (aw?.url && !seen.has(aw.url)) { seen.add(aw.url); arts.push(aw); }
        if (arts.length === 4) break;
      }
      if (arts.length >= 4) artHolder.replaceChildren(mosaic(arts, 320));
      else if (arts.length) artHolder.replaceChildren(artBox(arts[0], a.name, 320, '', true));
      if (arts.length) setHeroArt(arts[0]);
    }
  },

  async artist(view, alive) {
    const seed = view.seed || {};
    const photo = h('div', { class: 'nx-hero-art nx-hero-art--round' }, artBox(seed.artwork, seed.name, 320, '', true));
    const title = h('h1', { textContent: seed.name || '' });
    const kicker = h('div', { class: 'nx-kicker', textContent: 'Artiste' });
    let top = [];
    const playTop = (i, shuffle) => playWith([() => (top.length ? { songs: top.map((t) => t.id), startWith: i } : null)], shuffle);
    const hero = h('section', { class: 'nx-hero' },
      h('div', { class: 'nx-hero-bg' }),
      photo,
      h('div', { class: 'nx-hero-text' }, kicker, title,
        h('div', { class: 'nx-actions' },
          h('button', { class: 'nx-btn nx-btn--primary', onclick: () => playTop(0, false) }, icon('play'), 'Titres populaires'),
          h('button', { class: 'nx-btn', onclick: () => playTop(undefined, true) }, icon('shuffle'), 'Aléatoire'))));
    const list = trackList({ showArt: true, showAlbum: true, onPlay: (i) => playTop(i, false) });
    const albums = h('div', { class: 'nx-grid' }, skeletonCards(6));
    main.append(hero, section('Titres populaires', list.el), section('Albums', albums));

    const r = await api(`/v1/catalog/${sf()}/artists/${view.id}`, { views: 'top-songs,full-albums' });
    if (!alive()) return;
    const d = r.data?.[0] || {};
    const a = d.attributes || {};
    if (a.name) title.textContent = a.name;
    kicker.textContent = ['Artiste', a.genreNames?.[0]].filter(Boolean).join(' · ');
    if (a.artwork) {
      if (!seed.artwork) photo.replaceChildren(artBox(a.artwork, a.name, 320, '', true));
      hero.querySelector('.nx-hero-bg').style.backgroundImage = `url("${artUrl(a.artwork, 120)}")`;
    }
    top = d.views?.['top-songs']?.data || [];
    list.append(top);
    if (!top.length) list.empty('Aucun titre.');
    const al = d.views?.['full-albums']?.data || [];
    albums.replaceChildren(...(al.length ? al.map((x) => card(toItem(x))) : [h('div', { class: 'nx-empty nx-empty--small', textContent: 'Aucun album.' })]));
  },

  async search(view, alive) {
    const term = view.term;
    main.append(h('header', { class: 'nx-head' }, h('div', null,
      h('div', { class: 'nx-kicker', textContent: 'Recherche' }),
      h('h1', { textContent: `« ${term} »` }))));

    // Tes playlists : filtrage instantané en local.
    if (mk.isAuthorized) {
      const mine = (libraryPlaylistsCache || []).filter((p) => norm(p.attributes?.name).includes(norm(term))).slice(0, 12);
      if (mine.length) main.append(section('Tes playlists', h('div', { class: 'nx-grid' }, mine.map((p) => card(toItem(p))))));
    }

    const songsHolder = h('div', null, skeletonRows(5));
    const artistsHolder = h('div', { class: 'nx-grid nx-grid--small' });
    const albumsHolder = h('div', { class: 'nx-grid' });
    const playlistsHolder = h('div', { class: 'nx-grid' });
    const libHolder = h('div');
    const secSongs = section('Titres', songsHolder);
    const secArtists = section('Artistes', artistsHolder);
    const secAlbums = section('Albums', albumsHolder);
    const secPlaylists = section('Playlists', playlistsHolder);
    const secLib = section('Dans ta bibliothèque', libHolder);
    main.append(secSongs, secArtists, secAlbums, secPlaylists, secLib);
    for (const s of [secArtists, secAlbums, secPlaylists, secLib]) s.hidden = true;

    const [cat, lib] = await Promise.allSettled([
      api(`/v1/catalog/${sf()}/search`, { term, types: 'songs,albums,artists,playlists', limit: 12 }),
      mk.isAuthorized ? api('/v1/me/library/search', { term, types: 'library-songs', limit: 10 }) : Promise.resolve(null),
    ]);
    if (!alive()) return;

    const res = cat.status === 'fulfilled' ? cat.value?.results || {} : {};
    const songs = res.songs?.data || [];
    if (songs.length) {
      const tl = trackList({ showArt: true, showAlbum: true, onPlay: (i) => playWith([{ songs: songs.map((s) => s.id), startWith: i }]) });
      tl.append(songs);
      songsHolder.replaceChildren(tl.el);
    } else {
      secSongs.hidden = true;
    }
    const fill = (sec, holder, list) => {
      if (!list.length) return;
      holder.replaceChildren(...list.map((x) => card(toItem(x))));
      sec.hidden = false;
    };
    fill(secArtists, artistsHolder, res.artists?.data || []);
    fill(secAlbums, albumsHolder, res.albums?.data || []);
    fill(secPlaylists, playlistsHolder, res.playlists?.data || []);

    const libSongs = lib.status === 'fulfilled' ? lib.value?.results?.['library-songs']?.data || [] : [];
    if (libSongs.length) {
      const tl = trackList({ showArt: true, showAlbum: true, onPlay: (i) => playWith([{ songs: libSongs.map((s) => s.id), startWith: i }]) });
      tl.append(libSongs);
      libHolder.replaceChildren(tl.el);
      secLib.hidden = false;
    }
    if (cat.status === 'rejected') diag('search', { error: String(cat.reason?.message || cat.reason) });
    if (!songs.length && !res.artists?.data?.length && !res.albums?.data?.length && !res.playlists?.data?.length && !libSongs.length) {
      main.append(h('div', { class: 'nx-empty nx-empty--small', textContent: 'Aucun résultat.' }));
    }
  },
};

// ------------------------------------------------------------------ recherche (pendant la frappe)
let searchTimer = null;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const term = searchInput.value.trim();
    if (term.length >= 2) go({ name: 'search', term }, { replace: current?.name === 'search' });
    else if (!term && current?.name === 'search') back();
  }, 250);
});
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.stopPropagation();
    if (searchInput.value) { searchInput.value = ''; if (current?.name === 'search') back(); }
    searchInput.blur();
  }
});

// ------------------------------------------------------------------ clavier et souris
const typing = (e) => {
  const t = e.target;
  return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
};
window.addEventListener('keydown', (e) => {
  if (e.key === 'F7') {
    e.preventDefault();
    setActive(!document.documentElement.classList.contains('nx-on'));
    return;
  }
  if (!document.documentElement.classList.contains('nx-on') || typing(e)) return;
  if ((e.ctrlKey && e.key.toLowerCase() === 'k') || e.key === '/') {
    e.preventDefault();
    e.stopImmediatePropagation();
    searchInput.focus();
    searchInput.select();
  } else if (e.key === 'Escape' && !document.querySelector('#lf-focus.open')) {
    back();
  } else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement) && mk) {
    // On garde la main sur Espace pour éviter un double déclenchement par la page d'Apple.
    e.preventDefault();
    e.stopImmediatePropagation();
    if (mk.isPlaying) mk.pause(); else mk.play();
  }
}, true);
window.addEventListener('mouseup', (e) => {
  if (e.button === 3 && document.documentElement.classList.contains('nx-on')) { e.preventDefault(); back(); }
});

// ------------------------------------------------------------------ démarrage
const mount = () => {
  if (!document.body) { requestAnimationFrame(mount); return; }
  document.body.append(app, appleReturn);
};
mount();

launcher.whenMusicKit().then((instance) => {
  mk = instance;
  mk.addEventListener('nowPlayingItemDidChange', syncPlaying);
  mk.addEventListener('playbackStateDidChange', syncPlaying);
  mk.addEventListener('authorizationStatusDidChange', () => {
    cache.clear();
    libraryPlaylistsCache = null;
    go({ name: 'playlists' }, { root: true });
  });
  go({ name: 'playlists' }, { root: true });
  // Préchargement pour la recherche locale + une ligne dans launcher.log pour le diagnostic.
  if (mk.isAuthorized) {
    libraryPlaylists()
      .then((list) => diag('ready', { playlists: list.length }))
      .catch((e) => diag('library', { error: String(e?.message || e) }));
  }
});
