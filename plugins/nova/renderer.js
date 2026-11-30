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

// Tailles standard : la même pochette est réutilisée (cache) entre la grille, la liste et l'en-tête.
const ART_SIZES = [64, 128, 256, 512, 1024];
const artUrl = (artwork, px) => {
  const url = artwork && artwork.url;
  if (!url) return null;
  const want = px * Math.min(2, window.devicePixelRatio || 1);
  const size = ART_SIZES.find((s) => s >= want) || 1024;
  return url.replace('{w}', size).replace('{h}', size).replace('{c}', 'bb').replace('{f}', 'jpg');
};
const hue = (str) => {
  let x = 7;
  for (const ch of String(str || '')) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return x % 360;
};
// eager : visible tout de suite (chargée en priorité) ; sinon chargement différé natif, déclenché
// bien avant d'arriver à l'écran. L'image ne dépend d'aucun événement pour s'afficher.
const artBox = (artwork, name, px, extra = '', eager = false) => {
  const src = artUrl(artwork, px);
  if (src) {
    const img = h('img', { alt: '', decoding: 'async', loading: eager ? 'eager' : 'lazy' });
    if (eager) img.fetchPriority = 'high';
    img.src = src; // après « loading » pour que le mode de chargement soit bien pris en compte
    return h('div', { class: `nx-art ${extra}` }, img);
  }
  return h('div', { class: `nx-art nx-art--ph ${extra}`, style: `--h:${hue(name)}` },
    h('span', { textContent: (String(name || '?').trim().charAt(0) || '?').toUpperCase() }));
};
const mosaic = (artworks, px) => h('div', { class: 'nx-art nx-art--mosaic' },
  artworks.slice(0, 4).map((a) => h('img', { src: artUrl(a, px / 2), alt: '', decoding: 'async' })));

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
const searchBox = h('label', { class: 'nx-search' }, icon('search'), searchInput, h('kbd', { textContent: 'Ctrl K' }));
const backBtn = h('button', { class: 'nx-icon-btn nx-back', title: 'Retour (Échap)', onclick: () => back() }, icon('back'));
const maxBtn = h('button', { class: 'nx-win-btn', title: 'Agrandir', onclick: () => launcher.emit('window:maximize') }, icon('maximize'));
const app = h('div', { id: 'nx-app' },
  h('header', { id: 'nx-top' },
    h('div', { class: 'nx-top-left' },
      backBtn,
      h('div', { class: 'nx-brand' }, h('i'), 'nova'),
      h('nav', { class: 'nx-tabs' }, tabs.playlists, tabs.recents)),
    searchBox,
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
  // Transition animée seulement si la fenêtre est visible (sinon Chromium ne dessine pas et l'abandonne).
  if (document.startViewTransition && !reduceMotion && document.visibilityState === 'visible'
      && document.documentElement.classList.contains('nx-on')) {
    const vt = document.startViewTransition(paint);
    for (const p of [vt.ready, vt.finished, vt.updateCallbackDone]) p?.catch(() => {});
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
// Type de sortie d'après les infos d'Apple (« - Single » / « - EP » en fin de nom).
const releaseKind = (a) => (a.isSingle || / - Single$/.test(a.name || '') ? 'Single'
  : / - EP$/.test(a.name || '') ? 'EP' : a.isCompilation ? 'Compilation' : 'Album');
const cleanName = (n) => String(n || '').replace(/ - (Single|EP)$/, '');

// Sections de la page artiste : [vue Apple, titre, contexte des cartes].
// 'release' : sorties de l'artiste lui-même → la carte affiche « Single · 2024 » plutôt que l'artiste.
const ARTIST_SECTIONS = [
  ['full-albums', 'Albums', 'release'],
  ['singles', 'Singles et EP', 'release'],
  ['live-albums', 'Live', 'release'],
  ['compilation-albums', 'Compilations', 'release'],
  ['appears-on-albums', 'Apparaît sur'],
  ['featured-playlists', 'Playlists'],
  ['similar-artists', 'Artistes similaires'],
];
const ARTIST_VIEWS = ['top-songs', 'latest-release', ...ARTIST_SECTIONS.map(([k]) => k)];
const moreBtn = (onClick) => h('button', { class: 'nx-more', textContent: 'Tout voir', onclick: onClick });

const toItem = (r, ctx) => {
  const a = r.attributes || {};
  const isArtist = r.type === 'artists';
  const year = a.releaseDate?.slice(0, 4);
  let sub = '';
  if (r.type.includes('playlist')) sub = a.curatorName || (r.type === 'library-playlists' ? 'Ta playlist' : 'Playlist');
  else if (r.type.includes('album')) {
    sub = (ctx === 'release' ? [releaseKind(a), year] : [a.artistName, year]).filter(Boolean).join(' · ');
    return { type: r.type, id: r.id, name: cleanName(a.name) || '—', sub, artwork: a.artwork, round: false };
  }
  else if (r.type === 'stations') sub = 'Station';
  else if (isArtist) sub = a.genreNames?.[0] || 'Artiste';
  else sub = a.artistName || '';
  return { type: r.type, id: r.id, name: a.name || '—', sub, artwork: a.artwork, round: isArtist };
};

const card = (it, eager = false) => h('div', {
  class: `nx-card${it.round ? ' nx-card--round' : ''}`, tabIndex: 0,
  onclick: () => open(it),
  onkeydown: (e) => { if (e.key === 'Enter') open(it); },
},
h('div', { class: 'nx-card-art' },
  artBox(it.artwork, it.name, 240, '', eager),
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

// ------------------------------------------------------------------ liens artiste / album
const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};
const catalogSongId = (t) => (t.type === 'songs' ? t.id : t.attributes?.playParams?.catalogId) || null;

// Artistes / album d'un morceau : relation déjà fournie, sinon demandée au catalogue (mise en cache).
const songRelation = async (t, rel) => {
  const own = t.relationships?.[rel]?.data;
  if (own?.length && own[0].attributes) return own;
  const id = catalogSongId(t);
  if (!id) return own || [];
  return (await api(`/v1/catalog/${sf()}/songs/${id}/${rel}`)).data || [];
};

// Petit menu (quand un morceau a plusieurs artistes, par ex. « Tove Lo & Stromae »).
const picker = h('div', { id: 'nx-picker' });
const closePicker = () => picker.classList.remove('on');
const showPicker = (x, y, entries) => {
  picker.replaceChildren(...entries.map((en) => h('button', { textContent: en.label, onclick: () => { closePicker(); en.run(); } })));
  picker.classList.add('on');
  const r = picker.getBoundingClientRect();
  picker.style.left = `${Math.min(x, innerWidth - r.width - 8)}px`;
  picker.style.top = `${Math.min(y + 6, innerHeight - r.height - 8)}px`;
};
document.addEventListener('mousedown', (e) => { if (!picker.contains(e.target)) closePicker(); }, true);

const openArtists = (artists, x, y) => {
  const list = artists.filter((a) => a?.id);
  if (!list.length) { toast('Artiste introuvable'); return; }
  const go1 = (a) => open({ type: 'artists', id: a.id, name: a.attributes?.name || '', artwork: a.attributes?.artwork });
  if (list.length === 1) go1(list[0]);
  else showPicker(x, y, list.map((a) => ({ label: a.attributes?.name || 'Artiste', run: () => go1(a) })));
};
const openArtistOf = async (t, e) => {
  const { clientX: x, clientY: y } = e;
  try { openArtists(await songRelation(t, 'artists'), x, y); } catch { toast('Artiste introuvable'); }
};
const openAlbumOf = async (t) => {
  try {
    const al = (await songRelation(t, 'albums'))[0];
    if (al) open({ type: 'albums', id: al.id, name: al.attributes?.name || t.attributes?.albumName || '', artwork: al.attributes?.artwork });
    else toast('Album introuvable');
  } catch { toast('Album introuvable'); }
};
const link = (text, onClick, title) => h('span', {
  class: 'nx-link', textContent: text, title: title || text,
  onclick: (e) => { e.stopPropagation(); onClick(e); },
});

// Liste de morceaux rendue au fil de l'eau ; onPlay(index) lance la lecture à partir de ce morceau.
// albumMode : numéros de piste de l'album, pas de pochette ni de colonne album.
const trackList = ({ showArt = true, showAlbum = true, albumMode = false, onPlay }) => {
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
      const num = albumMode && a.trackNumber ? a.trackNumber : i + 1;
      frag.append(h('div', {
        class: 'nx-row', dataset: { ids: [t.id, pp.id, pp.catalogId].filter(Boolean).join('|') },
        onclick: () => onPlay(i),
      },
      h('div', { class: 'nx-num' }, h('span', { textContent: String(num) }), h('i', { class: 'nx-eq' }, h('b'), h('b'), h('b')), icon('play')),
      h('div', { class: 'nx-track' },
        showArt ? artBox(a.artwork, a.name, 48, 'nx-art--sm', i < 14) : null,
        h('div', { class: 'nx-track-text' },
          h('div', { class: 'nx-track-name' },
            h('span', { textContent: a.name || '—', title: a.name || '' }),
            a.contentRating === 'explicit' ? h('b', { class: 'nx-explicit', textContent: 'E', title: 'Explicite' }) : null),
          h('div', { class: 'nx-track-artist' }, a.artistName ? link(a.artistName, (e) => openArtistOf(t, e), `Voir ${a.artistName}`) : ''))),
      showAlbum ? h('div', { class: 'nx-track-album' }, a.albumName ? link(a.albumName, () => openAlbumOf(t), `Voir l'album ${a.albumName}`) : '') : null,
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
    grid.replaceChildren(...(sorted.length ? sorted.map((p, i) => card(toItem(p), i < 12)) : [h('div', { class: 'nx-empty nx-empty--small', textContent: 'Aucune playlist pour le moment.' })]));
  },

  async recents(view, alive) {
    if (!mk.isAuthorized) { main.append(signIn()); return; }
    const grid = h('div', { class: 'nx-grid' }, skeletonCards(12));
    main.append(h('header', { class: 'nx-head' }, h('div', null, h('h1', { textContent: 'Écouté récemment' }), h('p', { class: 'nx-sub', textContent: 'Albums, playlists et stations' }))), grid);
    const first = await api('/v1/me/recent/played', { limit: 10 }, 60 * 1000);
    const items = await paged(first, { limit: 10 }, 30);
    if (!alive()) return;
    grid.replaceChildren(...(items.length ? items.map((r, i) => card(toItem(r), i < 12)) : [h('div', { class: 'nx-empty nx-empty--small', textContent: 'Rien d\'écouté récemment.' })]));
  },

  async collection(view, alive) {
    const seed = view.seed || {};
    const isAlbum = view.type.includes('album');
    const artHolder = h('div', { class: 'nx-hero-art' }, artBox(seed.artwork, seed.name, 320, '', true));
    const title = h('h1', { textContent: seed.name || '' });
    const kicker = h('div', { class: 'nx-kicker', textContent: isAlbum ? 'Album' : 'Playlist' });
    const byline = h('div', { class: 'nx-byline' });
    const desc = h('p', { class: 'nx-desc' });
    const meta = h('div', { class: 'nx-meta' });
    const footnote = h('div', { class: 'nx-footnote' });
    const hero = h('section', { class: 'nx-hero' },
      h('div', { class: 'nx-hero-bg' }),
      artHolder,
      h('div', { class: 'nx-hero-text' }, kicker, title, byline, desc, meta,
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
    const list = trackList({ showArt: !isAlbum, showAlbum: !isAlbum, albumMode: isAlbum, onPlay: (i) => playFrom(i, false) });
    main.append(hero, list.el, footnote);

    const { meta: m, tracks: all } = await loadCollection(view.type, view.id, (items) => {
      if (!alive()) return;
      tracks = items;
      list.append(items);
    });
    if (!alive()) return;
    tracks = all;
    if (!all.length) list.empty(isAlbum ? 'Cet album est vide.' : 'Cette playlist est vide.');

    const a = m?.attributes || {};
    const name = a.name || seed.name || '';
    const total = all.reduce((s, t) => s + (t.attributes?.durationInMillis || 0), 0);
    const count = all.length ? `${plural(all.length, 'titre')} · ${fmtTotal(total)}` : '';

    if (isAlbum) {
      // Type, titre sans « - Single » / « - EP », artiste cliquable, année, genre, date, label.
      const kind = a.isSingle || / - Single$/.test(name) ? 'Single' : / - EP$/.test(name) ? 'EP' : a.isCompilation ? 'Compilation' : 'Album';
      kicker.textContent = kind;
      title.textContent = name.replace(/ - (Single|EP)$/, '');
      const artistIds = (m?.relationships?.artists?.data || []).filter((x) => x.id);
      const openAlbumArtists = async (e) => {
        const { clientX: x, clientY: y } = e;
        try {
          if (view.type === 'albums') {
            const r = await api(`/v1/catalog/${sf()}/albums/${view.id}/artists`);
            openArtists(r.data || artistIds, x, y);
          } else if (all[0]) {
            openArtists(await songRelation(all[0], 'artists'), x, y);
          }
        } catch { toast('Artiste introuvable'); }
      };
      byline.replaceChildren(
        a.artistName ? link(a.artistName, openAlbumArtists, `Voir ${a.artistName}`) : '',
        a.releaseDate ? h('span', { textContent: a.releaseDate.slice(0, 4) }) : null,
        a.genreNames?.[0] ? h('span', { textContent: a.genreNames[0] }) : null);
      meta.textContent = count;
      footnote.replaceChildren(
        a.releaseDate ? h('div', { textContent: `Sortie le ${fmtDate(a.releaseDate)}` }) : null,
        a.recordLabel ? h('div', { textContent: a.recordLabel }) : null,
        a.copyright ? h('div', { textContent: a.copyright }) : null);
    } else {
      title.textContent = name;
      const isMine = view.type === 'library-playlists';
      kicker.textContent = isMine ? 'Ta playlist' : 'Playlist';
      const updated = a.lastModifiedDate ? `Mise à jour le ${fmtDate(a.lastModifiedDate)}` : '';
      byline.replaceChildren(
        a.curatorName ? h('span', { class: 'nx-byline-strong', textContent: a.curatorName }) : null,
        updated ? h('span', { textContent: updated }) : null);
      meta.textContent = count;
    }
    desc.textContent = stripTags(a.description?.short || a.description?.standard || a.editorialNotes?.short || '');

    const artwork = a.artwork || seed.artwork;
    if (artwork) {
      if (!seed.artwork) artHolder.replaceChildren(artBox(artwork, name, 320, '', true));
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
      else if (arts.length) artHolder.replaceChildren(artBox(arts[0], name, 320, '', true));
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
    const topRow = h('div', { class: 'nx-search-top nx-artist-top' }, section('Titres populaires', list.el));
    const sections = h('div', null, h('div', { class: 'nx-grid' }, skeletonCards(6)));
    main.append(hero, topRow, sections);

    const r = await api(`/v1/catalog/${sf()}/artists/${view.id}`, { views: ARTIST_VIEWS.join(',') });
    if (!alive()) return;
    const d = r.data?.[0] || {};
    const a = d.attributes || {};
    const name = a.name || seed.name || '';
    title.textContent = name;
    kicker.textContent = ['Artiste', a.genreNames?.[0]].filter(Boolean).join(' · ');
    if (a.artwork) {
      if (!seed.artwork) photo.replaceChildren(artBox(a.artwork, name, 320, '', true));
      hero.querySelector('.nx-hero-bg').style.backgroundImage = `url("${artUrl(a.artwork, 120)}")`;
    }
    const views = d.views || {};
    const more = (key, label) => () => go({ name: 'artistMore', id: view.id, artist: name, key, label });

    // Dernière sortie (à gauche) + titres populaires (5, à droite).
    const latest = views['latest-release']?.data?.[0];
    if (latest) topRow.prepend(h('section', { class: 'nx-section' }, h('h2', { textContent: 'Dernière sortie' }), topCard(latest, 'release')));
    else topRow.classList.add('nx-artist-top--single');
    top = views['top-songs']?.data || [];
    list.append(top.slice(0, latest ? 5 : 10));
    if (!top.length) list.empty('Aucun titre.');
    if (top.length > 5 || views['top-songs']?.next) topRow.lastElementChild.querySelector('h2').append(moreBtn(more('top-songs', 'Titres populaires')));

    // Albums, singles et EP, live, compilations, apparitions, playlists, artistes similaires.
    const blocks = [];
    for (const [key, label, ctx] of ARTIST_SECTIONS) {
      const items = views[key]?.data || [];
      if (!items.length) continue;
      const s = section(label, h('div', { class: 'nx-shelf' }, items.map((x, i) => card(toItem(x, ctx), i < 6))));
      if (items.length > 6 || views[key]?.next) s.querySelector('h2').append(moreBtn(more(key, label)));
      blocks.push(s);
    }
    sections.replaceChildren(...(blocks.length ? blocks : [h('div', { class: 'nx-empty nx-empty--small', textContent: 'Aucune sortie trouvée.' })]));
  },

  // « Tout voir » d'une section d'artiste : grille (ou liste de titres) chargée page par page.
  async artistMore(view, alive) {
    const isSongs = view.key === 'top-songs';
    const ctx = (ARTIST_SECTIONS.find(([k]) => k === view.key) || [])[2];
    main.append(h('header', { class: 'nx-head' }, h('div', null,
      h('div', { class: 'nx-kicker' }, link(view.artist, () => back(), `Revenir à ${view.artist}`)),
      h('h1', { textContent: view.label }))));
    let items = [];
    const list = isSongs ? trackList({ onPlay: (i) => playWith([{ songs: items.map((t) => t.id), startWith: i }]) }) : null;
    const grid = isSongs ? null : h('div', { class: 'nx-grid' }, skeletonCards(12));
    main.append(isSongs ? list.el : grid);
    let shown = 0;
    const first = await api(`/v1/catalog/${sf()}/artists/${view.id}/view/${view.key}`, { limit: 50 });
    items = await paged(first, { limit: 50 }, 500, (all) => {
      if (!alive()) return;
      items = all;
      if (isSongs) list.append(all);
      else {
        if (!shown) grid.replaceChildren();
        grid.append(...all.slice(shown).map((x, i) => card(toItem(x, ctx), shown + i < 12)));
      }
      shown = all.length;
    });
    if (!alive()) return;
    if (!items.length) {
      if (isSongs) list.empty('Aucun titre.');
      else grid.replaceChildren(h('div', { class: 'nx-empty nx-empty--small', textContent: 'Rien ici.' }));
    }
  },

  // Page « tous les résultats » : filtres, meilleur résultat + titres, puis rangées qui défilent.
  async search(view, alive) {
    const term = view.term;
    const filter = view.filter || 'all';
    const FILTERS = [['all', 'Tout'], ['songs', 'Titres'], ['artists', 'Artistes'], ['albums', 'Albums'], ['playlists', 'Playlists'], ['library', 'Ma bibliothèque']];
    const body = h('div', { class: 'nx-search-body' }, h('div', { class: 'nx-tracks' }, skeletonRows(6)));
    main.append(
      h('header', { class: 'nx-head nx-head--search' }, h('div', null,
        h('div', { class: 'nx-kicker', textContent: 'Recherche' }),
        h('h1', { textContent: `« ${term} »` }))),
      h('div', { class: 'nx-chips' }, FILTERS.map(([id, label]) => h('button', {
        class: `nx-chip${id === filter ? ' on' : ''}`, textContent: label,
        onclick: () => { if (id !== filter) go({ name: 'search', term, filter: id }, { replace: true }); },
      }))),
      body);

    const mine = mk.isAuthorized ? (libraryPlaylistsCache || []).filter((p) => norm(p.attributes?.name).includes(norm(term))) : [];
    const single = !['all', 'library'].includes(filter);
    const [cat, lib] = await Promise.allSettled([
      filter === 'library' ? Promise.resolve(null)
        : api(`/v1/catalog/${sf()}/search`, { term, types: single ? filter : 'songs,albums,artists,playlists', limit: single ? 25 : 10, with: 'topResults' }),
      mk.isAuthorized && (filter === 'all' || filter === 'library')
        ? api('/v1/me/library/search', { term, types: 'library-songs,library-albums', limit: filter === 'library' ? 25 : 8 })
        : Promise.resolve(null),
    ]);
    if (!alive()) return;
    if (cat.status === 'rejected') diag('search', { error: String(cat.reason?.message || cat.reason) });
    const res = cat.status === 'fulfilled' ? cat.value?.results || {} : {};
    const lres = lib.status === 'fulfilled' ? lib.value?.results || {} : {};
    const songs = res.songs?.data || [];

    const songList = (list) => {
      const tl = trackList({ onPlay: (i) => playWith([{ songs: list.map((s) => s.id), startWith: i }]) });
      tl.append(list);
      return tl.el;
    };
    const shelf = (list) => h('div', { class: 'nx-shelf' }, list.map((x, i) => card(toItem(x), i < 8)));
    const grid = (list) => h('div', { class: 'nx-grid' }, list.map((x, i) => card(toItem(x), i < 12)));
    const out = [];

    if (filter === 'all') {
      const top = res.topResults?.data?.[0] || res.artists?.data?.[0] || res.albums?.data?.[0] || songs[0];
      if (top || songs.length) {
        out.push(h('div', { class: 'nx-search-top' },
          top ? h('section', { class: 'nx-section' }, h('h2', { textContent: 'Meilleur résultat' }), topCard(top)) : null,
          songs.length ? h('section', { class: 'nx-section' }, h('h2', { textContent: 'Titres' }), songList(songs.slice(0, 5))) : null));
      }
      if (mine.length) out.push(section('Tes playlists', shelf(mine)));
      for (const [key, label] of [['artists', 'Artistes'], ['albums', 'Albums'], ['playlists', 'Playlists']]) {
        const list = res[key]?.data || [];
        if (list.length) out.push(section(label, shelf(list)));
      }
      const libSongs = lres['library-songs']?.data || [];
      if (libSongs.length) out.push(section('Dans ta bibliothèque', songList(libSongs)));
    } else if (filter === 'library') {
      if (mine.length) out.push(section('Playlists', grid(mine)));
      const albums = lres['library-albums']?.data || [];
      if (albums.length) out.push(section('Albums', grid(albums)));
      const libSongs = lres['library-songs']?.data || [];
      if (libSongs.length) out.push(section('Titres', songList(libSongs)));
    } else if (filter === 'songs') {
      if (songs.length) out.push(songList(songs));
    } else {
      const list = res[filter]?.data || [];
      if (list.length) out.push(grid(list));
    }
    body.replaceChildren(...(out.length ? out : [h('div', { class: 'nx-empty nx-empty--small', textContent: 'Aucun résultat.' })]));
  },
};

const KIND = { artists: 'Artiste', albums: 'Album', playlists: 'Playlist', songs: 'Titre', stations: 'Station', 'library-songs': 'Titre', 'library-albums': 'Album', 'library-playlists': 'Ta playlist' };

// ctx 'release' : dernière sortie d'un artiste → date de sortie complète à la place de l'artiste.
const topCard = (r, ctx) => {
  const it = toItem(r, ctx);
  const a = r.attributes || {};
  const pill = r.type.includes('album') ? releaseKind(a) : KIND[r.type] || '';
  const sub = ctx === 'release' && a.releaseDate ? `Sortie le ${fmtDate(a.releaseDate)}` : it.sub;
  return h('div', { class: `nx-top-card${it.round ? ' nx-top-card--round' : ''}`, tabIndex: 0, onclick: () => open(it) },
    artBox(it.artwork, it.name, 128, 'nx-top-art', true),
    h('div', { class: 'nx-top-name', textContent: it.name, title: it.name }),
    h('div', { class: 'nx-top-sub' }, h('b', { class: 'nx-pill', textContent: pill }), sub ? h('span', { textContent: sub }) : null),
    h('button', { class: 'nx-card-play', title: 'Lecture', onclick: (e) => { e.stopPropagation(); playItem(it); } }, icon('play')));
};

// ------------------------------------------------------------------ recherche rapide (panneau sous la barre)
// Les résultats s'affichent par-dessus, sans quitter la page en cours. ↑ ↓ pour choisir, Entrée pour ouvrir.
const pop = h('div', { id: 'nx-pop' });
let popTimer = null;
let popToken = 0;
let popItems = [];
let popIndex = -1;

const popIsOpen = () => pop.classList.contains('on');
const placePop = () => {
  const r = searchBox.getBoundingClientRect();
  const width = Math.max(r.width, 460);
  pop.style.width = `${width}px`;
  pop.style.left = `${Math.max(8, Math.min(r.left, innerWidth - width - 8))}px`;
  pop.style.top = `${r.bottom + 8}px`;
  pop.style.maxHeight = `${Math.max(220, innerHeight - r.bottom - 130)}px`; // s'arrête au-dessus de la barre de lecture
};
const openPop = () => { placePop(); pop.classList.add('on'); };
const closePop = () => { pop.classList.remove('on'); popIndex = -1; };
addEventListener('resize', () => { if (popIsOpen()) placePop(); });

const showAllResults = () => {
  const term = searchInput.value.trim();
  if (!term) return;
  closePop();
  searchInput.blur();
  go({ name: 'search', term, filter: 'all' }, { replace: current?.name === 'search' });
};

const setPopIndex = (i) => {
  popIndex = i;
  popItems.forEach((el, k) => el.classList.toggle('on', k === i));
  popItems[i]?.scrollIntoView({ block: 'nearest' });
};

const popEntry = (r) => {
  const it = toItem(r);
  const isSong = r.type === 'songs' || r.type === 'library-songs';
  const activate = () => {
    closePop();
    searchInput.blur();
    open(it);
    if (isSong) toast(`Lecture : ${it.name}`);
  };
  const el = h('div', {
    class: 'nx-pop-item',
    onmousedown: (e) => e.preventDefault(), // garde le focus dans la barre de recherche
    onclick: activate,
    onmouseenter: () => setPopIndex(popItems.indexOf(el)),
  },
  h('div', { class: `nx-pop-art${it.round ? ' round' : ''}` }, artBox(it.artwork, it.name, 48, '', true)),
  h('div', { class: 'nx-pop-text' },
    h('div', { class: 'nx-pop-name', textContent: it.name }),
    h('div', { class: 'nx-pop-sub', textContent: [KIND[r.type], it.sub].filter(Boolean).join(' · ') })),
  isSong ? h('span', { class: 'nx-pop-hint', title: 'Lecture' }, icon('play')) : null);
  el.activate = activate;
  return el;
};

const renderPop = (term, res, mine) => {
  const top = res.topResults?.data?.slice(0, 2) || [];
  const fresh = (list) => list.filter((x) => !top.some((t) => t.id === x.id));
  const groups = [
    ['Tes playlists', mine.slice(0, 3)],
    ['Meilleurs résultats', top],
    ['Titres', fresh(res.songs?.data || []).slice(0, 4)],
    ['Artistes', fresh(res.artists?.data || []).slice(0, 3)],
    ['Albums', fresh(res.albums?.data || []).slice(0, 3)],
    ['Playlists', fresh(res.playlists?.data || []).slice(0, 2)],
  ].filter(([, list]) => list.length);
  popItems = [];
  const kids = [];
  for (const [label, list] of groups) {
    kids.push(h('div', { class: 'nx-pop-title', textContent: label }));
    for (const r of list) {
      const el = popEntry(r);
      popItems.push(el);
      kids.push(el);
    }
  }
  if (!groups.length) kids.push(h('div', { class: 'nx-pop-empty', textContent: 'Aucun résultat' }));
  kids.push(h('button', { class: 'nx-pop-all', onmousedown: (e) => e.preventDefault(), onclick: showAllResults },
    icon('search'), `Afficher tous les résultats pour « ${term} »`));
  pop.replaceChildren(...kids);
  popIndex = -1;
};

const runPop = async () => {
  const term = searchInput.value.trim();
  if (term.length < 2 || !mk) { closePop(); return; }
  const my = ++popToken;
  const mine = mk.isAuthorized ? (libraryPlaylistsCache || []).filter((p) => norm(p.attributes?.name).includes(norm(term))) : [];
  if (!popIsOpen()) {
    pop.replaceChildren(h('div', { class: 'nx-pop-empty', textContent: 'Recherche…' }));
    openPop();
  }
  try {
    const res = (await api(`/v1/catalog/${sf()}/search`, { term, types: 'songs,albums,artists,playlists', limit: 6, with: 'topResults' }, 60 * 1000)).results || {};
    if (my !== popToken || document.activeElement !== searchInput) return;
    renderPop(term, res, mine);
    openPop();
  } catch (e) {
    if (my !== popToken) return;
    renderPop(term, {}, mine);
    diag('search', { error: String(e?.message || e) });
  }
};

searchInput.addEventListener('input', () => {
  clearTimeout(popTimer);
  popTimer = setTimeout(runPop, 160);
});
searchInput.addEventListener('focus', () => {
  if (searchInput.value.trim().length >= 2 && pop.childElementCount) openPop();
});
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' && popItems.length) {
    e.preventDefault();
    if (!popIsOpen()) openPop();
    setPopIndex((popIndex + 1) % popItems.length);
  } else if (e.key === 'ArrowUp' && popItems.length) {
    e.preventDefault();
    setPopIndex(popIndex <= 0 ? popItems.length - 1 : popIndex - 1);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (popIsOpen() && popIndex >= 0) popItems[popIndex].activate();
    else showAllResults();
  } else if (e.key === 'Escape') {
    e.stopPropagation();
    if (popIsOpen()) closePop();
    else { searchInput.value = ''; searchInput.blur(); }
  }
});
document.addEventListener('mousedown', (e) => {
  if (popIsOpen() && !pop.contains(e.target) && !searchBox.contains(e.target)) closePop();
}, true);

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
  app.append(pop, picker);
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
