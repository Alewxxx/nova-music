// Nova — une interface Apple Music entièrement nouvelle, construite sur l'API MusicKit d'Apple.
// Seule la barre de lecture d'Apple (en bas) est conservée.
//   Ctrl+K ou /  : rechercher        Échap : retour        Espace : lecture / pause
//   F7           : basculer vers l'interface d'Apple (et revenir)
// Fluidité : données mises en cache, rendu progressif, images différées.
// Langues : français et anglais (STR ci-dessous), selon le réglage ⋯ → Langue du launcher.

const OFF_KEY = 'nova:off';
const SORT_KEY = 'nova:sort';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------ textes (fr / en)
const STR = {
  fr: {
    searchPh: 'Rechercher un titre, un artiste, une playlist…',
    tabPlaylists: 'Playlists', tabRecents: 'Récents',
    back: 'Retour (Échap)', menu: 'Menu', minimize: 'Réduire', maximize: 'Agrandir', restore: 'Restaurer', close: 'Fermer',
    focus: 'Vue Focus (F9)', toApple: "Basculer vers l'interface d'Apple (F7)", backToNova: '← Revenir à Nova',
    playFailed: 'Lecture impossible', loadFailed: "Oups, ça n'a pas chargé",
    secAlbums: 'Albums', secSingles: 'Singles et EP', secLive: 'Live', secCompilations: 'Compilations',
    secAppearsOn: 'Apparaît sur', secPlaylists: 'Playlists', secSimilar: 'Artistes similaires',
    seeAll: 'Tout voir', yourPlaylist: 'Ta playlist', playlist: 'Playlist', station: 'Station', artist: 'Artiste',
    play: 'Lecture', shuffle: 'Aléatoire', artistNotFound: 'Artiste introuvable', albumNotFound: 'Album introuvable',
    colTitle: 'Titre', colAlbum: 'Album', colTime: 'Durée', explicit: 'Explicite',
    goTo: (n) => `Voir ${n}`, goToAlbum: (n) => `Voir l'album ${n}`,
    signInTitle: 'Connecte-toi à Apple Music',
    signInText: 'Pour retrouver tes playlists. La recherche marche déjà sans connexion.',
    signIn: 'Se connecter',
    sortRecent: 'Modifiées récemment', sortAz: 'De A à Z', loading: 'Chargement…',
    myPlaylists: 'Mes playlists', nPlaylists: (n) => `${n} playlist${n > 1 ? 's' : ''}`, noPlaylists: 'Aucune playlist pour le moment.',
    recentTitle: 'Écouté récemment', recentSub: 'Albums, playlists et stations', recentEmpty: "Rien d'écouté récemment.",
    albumEmpty: 'Cet album est vide.', playlistEmpty: 'Cette playlist est vide.',
    nSongs: (n) => `${n} titre${n > 1 ? 's' : ''}`,
    releasedOn: (d) => `Sortie le ${d}`, updatedOn: (d) => `Mise à jour le ${d}`,
    topSongs: 'Titres populaires', latestRelease: 'Dernière sortie', noSongs: 'Aucun titre.',
    noReleases: 'Aucune sortie trouvée.', backTo: (n) => `Revenir à ${n}`, nothingHere: 'Rien ici.',
    fAll: 'Tout', fSongs: 'Titres', fArtists: 'Artistes', fAlbums: 'Albums', fPlaylists: 'Playlists', fLibrary: 'Ma bibliothèque',
    searchKicker: 'Recherche', quote: (s) => `« ${s} »`,
    topResult: 'Meilleur résultat', topResults: 'Meilleurs résultats', yourPlaylists: 'Tes playlists',
    inLibrary: 'Dans ta bibliothèque', noResults: 'Aucun résultat.', noResultsShort: 'Aucun résultat',
    showAll: (s) => `Afficher tous les résultats pour « ${s} »`, searching: 'Recherche…', nowPlaying: (s) => `Lecture : ${s}`,
    kArtist: 'Artiste', kAlbum: 'Album', kPlaylist: 'Playlist', kSong: 'Titre', kStation: 'Station', kYourPlaylist: 'Ta playlist',
    mPlay: 'Lecture', mShuffle: 'Aléatoire', mPlayNext: 'Lire ensuite', mPlayLater: 'Lire plus tard',
    mAddLibrary: 'Ajouter à la bibliothèque', mAddPlaylist: 'Ajouter à une playlist', mFav: 'Ajouter aux favoris',
    mUnfav: 'Retirer des favoris', mCredits: 'Crédits', mGoArtist: "Aller à l'artiste", mGoAlbum: "Aller à l'album",
    mCopyLink: 'Copier le lien', mBack: '← Retour', mNoPlaylist: 'Aucune playlist modifiable',
    qNext: 'Sera lu ensuite', qLater: 'Ajouté à la file d\'attente', addedLibrary: 'Ajouté à ta bibliothèque',
    addedTo: (n) => `Ajouté à « ${n} »`, favOn: 'Ajouté aux favoris', favOff: 'Retiré des favoris',
    linkCopied: 'Lien copié', actionFailed: 'Action impossible', creditsEmpty: 'Pas de crédits pour ce titre.',
  },
  en: {
    searchPh: 'Search songs, artists, playlists…',
    tabPlaylists: 'Playlists', tabRecents: 'Recent',
    back: 'Back (Esc)', menu: 'Menu', minimize: 'Minimize', maximize: 'Maximize', restore: 'Restore', close: 'Close',
    focus: 'Focus view (F9)', toApple: "Switch to Apple's interface (F7)", backToNova: '← Back to Nova',
    playFailed: "Couldn't play this", loadFailed: "Oops, this didn't load",
    secAlbums: 'Albums', secSingles: 'Singles & EPs', secLive: 'Live', secCompilations: 'Compilations',
    secAppearsOn: 'Appears on', secPlaylists: 'Playlists', secSimilar: 'Similar artists',
    seeAll: 'See all', yourPlaylist: 'Your playlist', playlist: 'Playlist', station: 'Station', artist: 'Artist',
    play: 'Play', shuffle: 'Shuffle', artistNotFound: 'Artist not found', albumNotFound: 'Album not found',
    colTitle: 'Title', colAlbum: 'Album', colTime: 'Time', explicit: 'Explicit',
    goTo: (n) => `Go to ${n}`, goToAlbum: (n) => `Go to album ${n}`,
    signInTitle: 'Sign in to Apple Music',
    signInText: 'To see your playlists. Search already works without signing in.',
    signIn: 'Sign in',
    sortRecent: 'Recently modified', sortAz: 'A to Z', loading: 'Loading…',
    myPlaylists: 'My playlists', nPlaylists: (n) => `${n} playlist${n === 1 ? '' : 's'}`, noPlaylists: 'No playlists yet.',
    recentTitle: 'Recently played', recentSub: 'Albums, playlists and stations', recentEmpty: 'Nothing played recently.',
    albumEmpty: 'This album is empty.', playlistEmpty: 'This playlist is empty.',
    nSongs: (n) => `${n} song${n === 1 ? '' : 's'}`,
    releasedOn: (d) => `Released ${d}`, updatedOn: (d) => `Updated ${d}`,
    topSongs: 'Top songs', latestRelease: 'Latest release', noSongs: 'No songs.',
    noReleases: 'No releases found.', backTo: (n) => `Back to ${n}`, nothingHere: 'Nothing here.',
    fAll: 'All', fSongs: 'Songs', fArtists: 'Artists', fAlbums: 'Albums', fPlaylists: 'Playlists', fLibrary: 'My library',
    searchKicker: 'Search', quote: (s) => `“${s}”`,
    topResult: 'Top result', topResults: 'Top results', yourPlaylists: 'Your playlists',
    inLibrary: 'In your library', noResults: 'No results.', noResultsShort: 'No results',
    showAll: (s) => `Show all results for “${s}”`, searching: 'Searching…', nowPlaying: (s) => `Playing: ${s}`,
    kArtist: 'Artist', kAlbum: 'Album', kPlaylist: 'Playlist', kSong: 'Song', kStation: 'Station', kYourPlaylist: 'Your playlist',
    mPlay: 'Play', mShuffle: 'Shuffle', mPlayNext: 'Play next', mPlayLater: 'Play later',
    mAddLibrary: 'Add to library', mAddPlaylist: 'Add to playlist', mFav: 'Favorite',
    mUnfav: 'Remove from favorites', mCredits: 'Credits', mGoArtist: 'Go to artist', mGoAlbum: 'Go to album',
    mCopyLink: 'Copy link', mBack: '← Back', mNoPlaylist: 'No editable playlist',
    qNext: 'Playing next', qLater: 'Added to queue', addedLibrary: 'Added to your library',
    addedTo: (n) => `Added to “${n}”`, favOn: 'Added to favorites', favOff: 'Removed from favorites',
    linkCopied: 'Link copied', actionFailed: "Couldn't do that", creditsEmpty: 'No credits for this song.',
  },
};
let LANG = typeof launcher.lang === 'function' ? launcher.lang() : 'fr';
const t = (key, ...args) => {
  const v = (STR[LANG] || STR.fr)[key] ?? STR.fr[key] ?? key;
  return typeof v === 'function' ? v(...args) : v;
};
const locale = () => (LANG === 'fr' ? 'fr-FR' : 'en-US');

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
  const hr = LANG === 'fr' ? 'h' : 'hr';
  return m >= 60 ? `${Math.floor(m / 60)} ${hr} ${String(m % 60).padStart(2, '0')} min` : `${m} min`;
};
const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
};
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
  toast(t('playFailed'));
  diag('play', { error: String(lastError?.message || lastError) });
  return false;
};

const playItem = (it, shuffle = false) => {
  const ty = it.type;
  if (ty === 'songs' || ty === 'library-songs') return playWith([{ song: it.id }]);
  if (ty === 'stations') return playWith([{ station: it.id }]);
  if (ty === 'artists') {
    return playWith([async () => {
      const r = await api(`/v1/catalog/${sf()}/artists/${it.id}`, { views: 'top-songs' });
      return { songs: (r.data?.[0]?.views?.['top-songs']?.data || []).map((s) => s.id) };
    }], shuffle);
  }
  const kind = ty.includes('album') ? 'album' : 'playlist';
  return playWith([
    { [kind]: it.id },
    async () => ({ songs: (await loadCollection(ty, it.id)).tracks.map((x) => x.id) }),
  ], shuffle);
};

const playingIds = () => {
  const it = mk && mk.nowPlayingItem;
  if (!it) return new Set();
  const pp = it.attributes?.playParams || {};
  return new Set([it.id, pp.id, pp.catalogId].filter(Boolean).map(String));
};

// ------------------------------------------------------------------ structure de l'interface
// Les textes de la barre du haut sont posés par applyChromeText() (et remis à jour si la langue change).
const main = h('main', { id: 'nx-main' });
const searchInput = h('input', { type: 'search', spellcheck: false, autocomplete: 'off' });
const tabs = {
  playlists: h('button', { class: 'nx-tab', onclick: () => go({ name: 'playlists' }, { root: true }) }),
  recents: h('button', { class: 'nx-tab', onclick: () => go({ name: 'recents' }, { root: true }) }),
};
const searchBox = h('label', { class: 'nx-search' }, icon('search'), searchInput, h('kbd', { textContent: 'Ctrl K' }));
// La flèche retour garde toujours sa place (grisée sans historique) : rien ne bouge en haut à gauche.
const backBtn = h('button', { class: 'nx-icon-btn nx-back', onclick: () => back() }, icon('back'));
const focusBtn = h('button', { class: 'nx-icon-btn', onclick: () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F9' })) }, icon('focus'));
const appleBtn = h('button', { class: 'nx-pill-btn', textContent: 'Apple', onclick: () => setActive(false) });
const menuBtn = h('button', { class: 'nx-win-btn', onclick: () => launcher.emit('window:menu') }, icon('more'));
const minBtn = h('button', { class: 'nx-win-btn', onclick: () => launcher.emit('window:minimize') }, icon('minimize'));
const maxBtn = h('button', { class: 'nx-win-btn', onclick: () => launcher.emit('window:maximize') }, icon('maximize'));
const closeBtn = h('button', { class: 'nx-win-btn nx-win-close', onclick: () => launcher.emit('window:close') }, icon('close'));
const app = h('div', { id: 'nx-app' },
  h('header', { id: 'nx-top' },
    h('div', { class: 'nx-top-left' },
      backBtn,
      h('div', { class: 'nx-brand', textContent: 'nova' }),
      h('nav', { class: 'nx-tabs' }, tabs.playlists, tabs.recents)),
    searchBox,
    h('div', { class: 'nx-top-right' },
      focusBtn,
      appleBtn,
      h('div', { class: 'nx-win' }, menuBtn, minBtn, maxBtn, closeBtn))),
  main,
  toastEl);
const appleReturn = h('button', { id: 'nx-return', title: 'F7', onclick: () => setActive(true) });

let maximized = false;
const applyChromeText = () => {
  searchInput.placeholder = t('searchPh');
  tabs.playlists.textContent = t('tabPlaylists');
  tabs.recents.textContent = t('tabRecents');
  backBtn.title = t('back');
  focusBtn.title = t('focus');
  appleBtn.title = t('toApple');
  menuBtn.title = t('menu');
  minBtn.title = t('minimize');
  maxBtn.title = maximized ? t('restore') : t('maximize');
  closeBtn.title = t('close');
  appleReturn.textContent = t('backToNova');
};
applyChromeText();

// Bouton agrandir / restaurer, mis à jour quand la fenêtre change d'état.
launcher.on('window:state', (s) => {
  maximized = !!s?.maximized;
  maxBtn.replaceChildren(icon(maximized ? 'restore' : 'maximize'));
  maxBtn.title = maximized ? t('restore') : t('maximize');
});

// ------------------------------------------------------------------ navigation
const stack = [];
let current = null;
let token = 0;

const updateChrome = () => {
  for (const [name, btn] of Object.entries(tabs)) btn.classList.toggle('on', current?.name === name);
  backBtn.classList.toggle('on', stack.length > 0);
  backBtn.disabled = stack.length === 0;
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
        main.append(h('div', { class: 'nx-empty' }, h('h2', { textContent: t('loadFailed') }), h('p', { textContent: String(e?.message || e) })));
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

// root : onglet principal (vide l'historique) ; replace : remplace la vue courante (ex. filtre de recherche)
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
// Type de sortie d'après les infos d'Apple (« - Single » / « - EP » en fin de nom). Mêmes mots en anglais.
const releaseKind = (a) => (a.isSingle || / - Single$/.test(a.name || '') ? 'Single'
  : / - EP$/.test(a.name || '') ? 'EP' : a.isCompilation ? 'Compilation' : 'Album');
const cleanName = (n) => String(n || '').replace(/ - (Single|EP)$/, '');

// Sections de la page artiste : [vue Apple, clé du titre, contexte des cartes].
// 'release' : sorties de l'artiste lui-même → la carte affiche « Single · 2024 » plutôt que l'artiste.
const ARTIST_SECTIONS = [
  ['full-albums', 'secAlbums', 'release'],
  ['singles', 'secSingles', 'release'],
  ['live-albums', 'secLive', 'release'],
  ['compilation-albums', 'secCompilations', 'release'],
  ['appears-on-albums', 'secAppearsOn'],
  ['featured-playlists', 'secPlaylists'],
  ['similar-artists', 'secSimilar'],
];
const ARTIST_VIEWS = ['top-songs', 'latest-release', ...ARTIST_SECTIONS.map(([k]) => k)];
const moreBtn = (onClick) => h('button', { class: 'nx-more', textContent: t('seeAll'), onclick: onClick });

const KIND_KEYS = {
  artists: 'kArtist', albums: 'kAlbum', playlists: 'kPlaylist', songs: 'kSong', stations: 'kStation',
  'library-songs': 'kSong', 'library-albums': 'kAlbum', 'library-playlists': 'kYourPlaylist',
};
const kindLabel = (type) => (KIND_KEYS[type] ? t(KIND_KEYS[type]) : '');

const toItem = (r, ctx) => {
  const a = r.attributes || {};
  const isArtist = r.type === 'artists';
  const year = a.releaseDate?.slice(0, 4);
  let sub = '';
  if (r.type.includes('playlist')) sub = a.curatorName || (r.type === 'library-playlists' ? t('yourPlaylist') : t('playlist'));
  else if (r.type.includes('album')) {
    sub = (ctx === 'release' ? [releaseKind(a), year] : [a.artistName, year]).filter(Boolean).join(' · ');
    return { type: r.type, id: r.id, name: cleanName(a.name) || '—', sub, artwork: a.artwork, round: false, url: a.url, raw: r };
  }
  else if (r.type === 'stations') sub = t('station');
  else if (isArtist) sub = a.genreNames?.[0] || t('artist');
  else sub = a.artistName || '';
  return { type: r.type, id: r.id, name: a.name || '—', sub, artwork: a.artwork, round: isArtist, url: a.url, raw: r };
};

const card = (it, eager = false) => h('div', {
  class: `nx-card${it.round ? ' nx-card--round' : ''}`, tabIndex: 0,
  onclick: () => open(it),
  oncontextmenu: (e) => openMenu(e, itemMenu(it)),
  onkeydown: (e) => { if (e.key === 'Enter') open(it); },
},
h('div', { class: 'nx-card-art' },
  artBox(it.artwork, it.name, 240, '', eager),
  h('button', { class: 'nx-card-play', title: t('play'), onclick: (e) => { e.stopPropagation(); playItem(it); } }, icon('play'))),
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
const catalogSongId = (tr) => (tr.type === 'songs' ? tr.id : tr.attributes?.playParams?.catalogId) || null;

// Artistes / album d'un morceau : relation déjà fournie, sinon demandée au catalogue (mise en cache).
const songRelation = async (tr, rel) => {
  const own = tr.relationships?.[rel]?.data;
  if (own?.length && own[0].attributes) return own;
  const id = catalogSongId(tr);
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
  if (!list.length) { toast(t('artistNotFound')); return; }
  const go1 = (a) => open({ type: 'artists', id: a.id, name: a.attributes?.name || '', artwork: a.attributes?.artwork });
  if (list.length === 1) go1(list[0]);
  else showPicker(x, y, list.map((a) => ({ label: a.attributes?.name || t('artist'), run: () => go1(a) })));
};
const openArtistOf = async (tr, e) => {
  const { clientX: x, clientY: y } = e;
  try { openArtists(await songRelation(tr, 'artists'), x, y); } catch { toast(t('artistNotFound')); }
};
const openAlbumOf = async (tr) => {
  try {
    const al = (await songRelation(tr, 'albums'))[0];
    if (al) open({ type: 'albums', id: al.id, name: al.attributes?.name || tr.attributes?.albumName || '', artwork: al.attributes?.artwork });
    else toast(t('albumNotFound'));
  } catch { toast(t('albumNotFound')); }
};
const link = (text, onClick, title) => h('span', {
  class: 'nx-link', textContent: text, title: title || text,
  onclick: (e) => { e.stopPropagation(); onClick(e); },
});

// ------------------------------------------------------------------ menu clic droit
// Entrées : { label, run(pos), disabled, sub() → entrées, init(el) } ou '-' (séparateur).
const menuEl = h('div', { id: 'nx-menu', role: 'menu' });
let menuPos = { clientX: 0, clientY: 0 };
const menuIsOpen = () => menuEl.classList.contains('on');
const closeMenu = () => menuEl.classList.remove('on');
const renderMenu = (entries) => {
  menuEl.replaceChildren(...entries.map((en) => {
    if (en === '-') return h('div', { class: 'nx-menu-sep' });
    const btn = h('button', {
      class: `nx-menu-item${en.sub ? ' has-sub' : ''}`, disabled: !!en.disabled, role: 'menuitem',
      onclick: (e) => {
        e.stopPropagation();
        if (en.sub) { renderMenu(en.sub()); placeMenu(); return; }
        closeMenu();
        en.run?.(menuPos);
      },
    }, h('span', { textContent: en.label }));
    en.init?.(btn);
    return btn;
  }));
};
const placeMenu = () => {
  const r = menuEl.getBoundingClientRect();
  menuEl.style.left = `${Math.max(8, Math.min(menuPos.clientX, innerWidth - r.width - 8))}px`;
  menuEl.style.top = `${Math.max(8, Math.min(menuPos.clientY, innerHeight - r.height - 8))}px`;
};
const openMenu = (e, entries) => {
  e.preventDefault();
  e.stopPropagation();
  closePicker();
  menuPos = { clientX: e.clientX, clientY: e.clientY };
  renderMenu(entries);
  menuEl.classList.add('on');
  placeMenu();
};
document.addEventListener('mousedown', (e) => { if (menuIsOpen() && !menuEl.contains(e.target)) closeMenu(); }, true);
addEventListener('blur', closeMenu);

// Écritures dans le compte (bibliothèque, playlists, favoris) : requêtes POST / PUT / DELETE de l'API Apple.
const apiSend = (path, method, body, params = {}) => mk.api.music(path, params, {
  fetchOptions: { method, ...(body ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}) },
});
const attempt = async (fn, okText) => {
  try { await fn(); if (okText) toast(okText); return true; } catch (err) {
    toast(t('actionFailed'));
    diag('action', { error: String(err?.message || err?.errorCode || err) });
    return false;
  }
};
const queueAdd = (where, opts) => attempt(() => (where === 'next' ? mk.playNext(opts) : mk.playLater(opts)), where === 'next' ? t('qNext') : t('qLater'));
const addToLibrary = (kind, id) => attempt(() => apiSend('/v1/me/library', 'POST', null, { [`ids[${kind}]`]: id }), t('addedLibrary'));
const copyText = (text) => attempt(() => navigator.clipboard.writeText(text), t('linkCopied'));
const forget = (needle) => { for (const k of [...cache.keys()]) if (k.includes(needle)) cache.delete(k); };

// Lien public d'un titre (les titres de la bibliothèque passent par leur équivalent du catalogue).
const songUrl = async (tr) => {
  if (tr.attributes?.url) return tr.attributes.url;
  const cid = catalogSongId(tr);
  if (!cid) return null;
  return (await api(`/v1/catalog/${sf()}/songs/${cid}`)).data?.[0]?.attributes?.url || null;
};

const playlistSubmenu = (tr) => () => {
  const editable = (libraryPlaylistsCache || []).filter((p) => p.attributes?.canEdit !== false);
  const back = { label: t('mBack'), sub: () => songMenu(tr) };
  if (!editable.length) return [back, '-', { label: t('mNoPlaylist'), disabled: true }];
  return [back, '-', ...editable.slice(0, 40).map((p) => ({
    label: p.attributes?.name || '—',
    run: () => attempt(async () => {
      await apiSend(`/v1/me/library/playlists/${p.id}/tracks`, 'POST', { data: [{ id: tr.id, type: tr.type === 'library-songs' ? 'library-songs' : 'songs' }] });
      forget(p.id);
    }, t('addedTo', p.attributes?.name || '')),
  }))];
};

// Favori (« étoile » d'Apple Music) : lu à l'ouverture du menu, puis basculé.
const favEntry = (cid) => {
  let loved = false;
  return {
    label: t('mFav'),
    disabled: !cid,
    init: (btn) => {
      if (!cid) return;
      mk.api.music(`/v1/me/ratings/songs/${cid}`)
        .then((r) => {
          loved = r.data?.data?.[0]?.attributes?.value === 1;
          if (loved) btn.firstChild.textContent = t('mUnfav');
        })
        .catch(() => { /* 404 : pas encore favori */ });
    },
    run: () => attempt(
      () => (loved
        ? apiSend(`/v1/me/ratings/songs/${cid}`, 'DELETE')
        : apiSend(`/v1/me/ratings/songs/${cid}`, 'PUT', { type: 'rating', attributes: { value: 1 } })),
      loved ? t('favOff') : t('favOn')),
  };
};

const songMenu = (tr) => {
  const cid = catalogSongId(tr);
  const desc = { song: tr.id };
  return [
    { label: t('mPlay'), run: () => playWith([desc]) },
    { label: t('mPlayNext'), run: () => queueAdd('next', desc) },
    { label: t('mPlayLater'), run: () => queueAdd('later', desc) },
    '-',
    { label: t('mAddLibrary'), disabled: !cid || tr.type === 'library-songs' || !mk.isAuthorized, run: () => addToLibrary('songs', cid) },
    { label: t('mAddPlaylist'), disabled: !mk.isAuthorized, sub: playlistSubmenu(tr) },
    mk.isAuthorized ? favEntry(cid) : { label: t('mFav'), disabled: true },
    '-',
    { label: t('mCredits'), disabled: !cid, run: () => showCredits(tr) },
    { label: t('mGoArtist'), run: (pos) => openArtistOf(tr, pos) },
    { label: t('mGoAlbum'), run: () => openAlbumOf(tr) },
    '-',
    { label: t('mCopyLink'), run: async () => { const url = await songUrl(tr).catch(() => null); if (url) copyText(url); else toast(t('actionFailed')); } },
  ];
};

// Menu d'une carte (album, playlist, artiste, station).
const itemMenu = (it) => {
  const ty = it.type;
  if (ty === 'songs' || ty === 'library-songs') return songMenu(it.raw || { id: it.id, type: ty, attributes: {} });
  const copy = it.url ? [{ label: t('mCopyLink'), run: () => copyText(it.url) }] : [];
  if (ty === 'artists') {
    return [
      { label: t('mPlay'), run: () => playItem(it) },
      { label: t('mShuffle'), run: () => playItem(it, true) },
      ...(copy.length ? ['-', ...copy] : []),
    ];
  }
  if (ty === 'stations') return [{ label: t('mPlay'), run: () => playItem(it) }, ...(copy.length ? ['-', ...copy] : [])];
  const kind = ty.includes('album') ? 'album' : 'playlist';
  const isCatalog = ty === 'albums' || ty === 'playlists';
  return [
    { label: t('mPlay'), run: () => playItem(it) },
    { label: t('mShuffle'), run: () => playItem(it, true) },
    { label: t('mPlayNext'), run: () => queueAdd('next', { [kind]: it.id }) },
    { label: t('mPlayLater'), run: () => queueAdd('later', { [kind]: it.id }) },
    '-',
    { label: t('mAddLibrary'), disabled: !isCatalog || !mk.isAuthorized, run: () => addToLibrary(ty, it.id) },
    ...(ty === 'albums' ? [{
      label: t('mGoArtist'),
      run: async (pos) => {
        try { openArtists((await api(`/v1/catalog/${sf()}/albums/${it.id}/artists`)).data || [], pos.clientX, pos.clientY); }
        catch { toast(t('artistNotFound')); }
      },
    }] : []),
    ...(copy.length ? ['-', ...copy] : []),
  ];
};

// ------------------------------------------------------------------ crédits d'un titre
const creditsEl = h('div', { id: 'nx-credits', onclick: (e) => { if (e.target === creditsEl) closeCredits(); } });
const closeCredits = () => creditsEl.classList.remove('on');
const showCredits = async (tr) => {
  const a = tr.attributes || {};
  const body = h('div', { class: 'nx-credits-body' }, h('div', { class: 'nx-tracks' }, skeletonRows(4)));
  creditsEl.replaceChildren(h('div', { class: 'nx-credits-card' },
    h('button', { class: 'nx-credits-close', title: t('close'), onclick: closeCredits }, icon('close')),
    h('div', { class: 'nx-kicker', textContent: t('mCredits') }),
    h('h2', { textContent: a.name || '' }),
    h('div', { class: 'nx-credits-sub', textContent: [a.artistName, a.albumName].filter(Boolean).join(' · ') }),
    body));
  creditsEl.classList.add('on');
  try {
    const cats = (await api(`/v1/catalog/${sf()}/songs/${catalogSongId(tr)}/credits`)).data || [];
    const blocks = cats.map((c) => h('section', { class: 'nx-credits-cat' },
      h('h3', { textContent: c.attributes?.title || '' }),
      (c.relationships?.['credit-artists']?.data || []).map((p) => h('div', { class: 'nx-credit' },
        h('div', { class: 'nx-credit-name', textContent: p.attributes?.name || '—' }),
        h('div', { class: 'nx-credit-roles', textContent: (p.attributes?.roleNames || []).join(', ') })))));
    body.replaceChildren(...(blocks.length ? blocks : [h('p', { class: 'nx-sub', textContent: t('creditsEmpty') })]));
  } catch {
    body.replaceChildren(h('p', { class: 'nx-sub', textContent: t('creditsEmpty') }));
  }
};

// Liste de morceaux rendue au fil de l'eau ; onPlay(index) lance la lecture à partir de ce morceau.
// albumMode : numéros de piste de l'album, pas de pochette ni de colonne album.
const trackList = ({ showArt = true, showAlbum = true, albumMode = false, onPlay }) => {
  const list = h('div', { class: `nx-tracks${showAlbum ? '' : ' nx-tracks--noalbum'}` },
    h('div', { class: 'nx-row nx-row--head' },
      h('div', { textContent: '#' }), h('div', { textContent: t('colTitle') }),
      showAlbum ? h('div', { textContent: t('colAlbum') }) : null, h('div', { textContent: t('colTime') })),
    skeletonRows(8));
  let rendered = 0;
  const append = (tracks) => {
    if (rendered === 0) list.querySelectorAll('.nx-skel').forEach((s) => s.remove());
    const frag = document.createDocumentFragment();
    for (let i = rendered; i < tracks.length; i++) {
      const tr = tracks[i];
      const a = tr.attributes || {};
      const pp = a.playParams || {};
      const num = albumMode && a.trackNumber ? a.trackNumber : i + 1;
      frag.append(h('div', {
        class: 'nx-row', dataset: { ids: [tr.id, pp.id, pp.catalogId].filter(Boolean).join('|') },
        onclick: () => onPlay(i),
        oncontextmenu: (e) => openMenu(e, songMenu(tr)),
      },
      h('div', { class: 'nx-num' }, h('span', { textContent: String(num) }), h('i', { class: 'nx-eq' }, h('b'), h('b'), h('b')), icon('play')),
      h('div', { class: 'nx-track' },
        showArt ? artBox(a.artwork, a.name, 48, 'nx-art--sm', i < 14) : null,
        h('div', { class: 'nx-track-text' },
          h('div', { class: 'nx-track-name' },
            h('span', { textContent: a.name || '—', title: a.name || '' }),
            a.contentRating === 'explicit' ? h('b', { class: 'nx-explicit', textContent: 'E', title: t('explicit') }) : null),
          h('div', { class: 'nx-track-artist' }, a.artistName ? link(a.artistName, (e) => openArtistOf(tr, e), t('goTo', a.artistName)) : ''))),
      showAlbum ? h('div', { class: 'nx-track-album' }, a.albumName ? link(a.albumName, () => openAlbumOf(tr), t('goToAlbum', a.albumName)) : '') : null,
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
  h('div', { class: 'nx-brand nx-brand--big', textContent: 'nova' }),
  h('h2', { textContent: t('signInTitle') }),
  h('p', { textContent: t('signInText') }),
  h('button', { class: 'nx-btn nx-btn--primary', textContent: t('signIn'), onclick: () => mk.authorize().catch(() => {}) }));

const VIEWS = {
  async playlists(view, alive) {
    if (!mk.isAuthorized) { main.append(signIn()); return; }
    const sortMode = (() => { try { return localStorage.getItem(SORT_KEY) || 'recent'; } catch { return 'recent'; } })();
    const sub = h('p', { class: 'nx-sub', textContent: t('loading') });
    const select = h('select', {
      class: 'nx-select',
      onchange: () => { try { localStorage.setItem(SORT_KEY, select.value); } catch { /* ignoré */ } go({ name: 'playlists' }, { replace: true }); },
    },
    h('option', { value: 'recent', textContent: t('sortRecent'), selected: sortMode === 'recent' }),
    h('option', { value: 'az', textContent: t('sortAz'), selected: sortMode === 'az' }));
    const grid = h('div', { class: 'nx-grid' }, skeletonCards(12));
    main.append(h('header', { class: 'nx-head' }, h('div', null, h('h1', { textContent: t('myPlaylists') }), sub), select), grid);

    const items = await libraryPlaylists();
    if (!alive()) return;
    const time = (p) => Date.parse(p.attributes?.lastModifiedDate || p.attributes?.dateAdded || 0) || 0;
    const sorted = [...items].sort(sortMode === 'az'
      ? (a, b) => (a.attributes?.name || '').localeCompare(b.attributes?.name || '', LANG, { sensitivity: 'base' })
      : (a, b) => time(b) - time(a));
    sub.textContent = t('nPlaylists', items.length);
    grid.replaceChildren(...(sorted.length ? sorted.map((p, i) => card(toItem(p), i < 12)) : [h('div', { class: 'nx-empty nx-empty--small', textContent: t('noPlaylists') })]));
  },

  async recents(view, alive) {
    if (!mk.isAuthorized) { main.append(signIn()); return; }
    const grid = h('div', { class: 'nx-grid' }, skeletonCards(12));
    main.append(h('header', { class: 'nx-head' }, h('div', null, h('h1', { textContent: t('recentTitle') }), h('p', { class: 'nx-sub', textContent: t('recentSub') }))), grid);
    const first = await api('/v1/me/recent/played', { limit: 10 }, 60 * 1000);
    const items = await paged(first, { limit: 10 }, 30);
    if (!alive()) return;
    grid.replaceChildren(...(items.length ? items.map((r, i) => card(toItem(r), i < 12)) : [h('div', { class: 'nx-empty nx-empty--small', textContent: t('recentEmpty') })]));
  },

  async collection(view, alive) {
    const seed = view.seed || {};
    const isAlbum = view.type.includes('album');
    const artHolder = h('div', { class: 'nx-hero-art' }, artBox(seed.artwork, seed.name, 320, '', true));
    const title = h('h1', { textContent: seed.name || '' });
    const kicker = h('div', { class: 'nx-kicker', textContent: isAlbum ? t('kAlbum') : t('kPlaylist') });
    const byline = h('div', { class: 'nx-byline' });
    const desc = h('p', { class: 'nx-desc' });
    const meta = h('div', { class: 'nx-meta' });
    const footnote = h('div', { class: 'nx-footnote' });
    let tracks = [];
    const kind = isAlbum ? 'album' : 'playlist';
    const playFrom = (index, shuffle) => playWith([
      { [kind]: view.id, startWith: index },
      () => (tracks.length ? { songs: tracks.map((x) => x.id), startWith: index } : null),
    ], shuffle);
    const hero = h('section', { class: 'nx-hero' },
      h('div', { class: 'nx-hero-bg' }),
      artHolder,
      h('div', { class: 'nx-hero-text' }, kicker, title, byline, desc, meta,
        h('div', { class: 'nx-actions' },
          h('button', { class: 'nx-btn nx-btn--primary', onclick: () => playFrom(0, false) }, icon('play'), t('play')),
          h('button', { class: 'nx-btn', onclick: () => playFrom(undefined, true) }, icon('shuffle'), t('shuffle')))));
    const setHeroArt = (artwork) => {
      const url = artUrl(artwork, 120);
      if (url) hero.querySelector('.nx-hero-bg').style.backgroundImage = `url("${url}")`;
    };
    setHeroArt(seed.artwork);

    const list = trackList({ showArt: !isAlbum, showAlbum: !isAlbum, albumMode: isAlbum, onPlay: (i) => playFrom(i, false) });
    main.append(hero, list.el, footnote);

    const { meta: m, tracks: all } = await loadCollection(view.type, view.id, (items) => {
      if (!alive()) return;
      tracks = items;
      list.append(items);
    });
    if (!alive()) return;
    tracks = all;
    if (!all.length) list.empty(isAlbum ? t('albumEmpty') : t('playlistEmpty'));

    const a = m?.attributes || {};
    const name = a.name || seed.name || '';
    const total = all.reduce((s, x) => s + (x.attributes?.durationInMillis || 0), 0);
    const count = all.length ? `${t('nSongs', all.length)} · ${fmtTotal(total)}` : '';

    if (isAlbum) {
      // Type, titre sans « - Single » / « - EP », artiste cliquable, année, genre, date, label.
      kicker.textContent = releaseKind({ ...a, name });
      title.textContent = cleanName(name);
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
        } catch { toast(t('artistNotFound')); }
      };
      byline.replaceChildren(
        a.artistName ? link(a.artistName, openAlbumArtists, t('goTo', a.artistName)) : '',
        a.releaseDate ? h('span', { textContent: a.releaseDate.slice(0, 4) }) : null,
        a.genreNames?.[0] ? h('span', { textContent: a.genreNames[0] }) : null);
      meta.textContent = count;
      footnote.replaceChildren(
        a.releaseDate ? h('div', { textContent: t('releasedOn', fmtDate(a.releaseDate)) }) : null,
        a.recordLabel ? h('div', { textContent: a.recordLabel }) : null,
        a.copyright ? h('div', { textContent: a.copyright }) : null);
    } else {
      title.textContent = name;
      kicker.textContent = view.type === 'library-playlists' ? t('yourPlaylist') : t('kPlaylist');
      byline.replaceChildren(
        a.curatorName ? h('span', { class: 'nx-byline-strong', textContent: a.curatorName }) : null,
        a.lastModifiedDate ? h('span', { textContent: t('updatedOn', fmtDate(a.lastModifiedDate)) }) : null);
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
      for (const x of all) {
        const aw = x.attributes?.artwork;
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
    const kicker = h('div', { class: 'nx-kicker', textContent: t('artist') });
    let top = [];
    const playTop = (i, shuffle) => playWith([() => (top.length ? { songs: top.map((x) => x.id), startWith: i } : null)], shuffle);
    const hero = h('section', { class: 'nx-hero' },
      h('div', { class: 'nx-hero-bg' }),
      photo,
      h('div', { class: 'nx-hero-text' }, kicker, title,
        h('div', { class: 'nx-actions' },
          h('button', { class: 'nx-btn nx-btn--primary', onclick: () => playTop(0, false) }, icon('play'), t('topSongs')),
          h('button', { class: 'nx-btn', onclick: () => playTop(undefined, true) }, icon('shuffle'), t('shuffle')))));
    const list = trackList({ showArt: true, showAlbum: true, onPlay: (i) => playTop(i, false) });
    const topRow = h('div', { class: 'nx-search-top nx-artist-top' }, section(t('topSongs'), list.el));
    const sections = h('div', null, h('div', { class: 'nx-grid' }, skeletonCards(6)));
    main.append(hero, topRow, sections);

    const r = await api(`/v1/catalog/${sf()}/artists/${view.id}`, { views: ARTIST_VIEWS.join(',') });
    if (!alive()) return;
    const d = r.data?.[0] || {};
    const a = d.attributes || {};
    const name = a.name || seed.name || '';
    title.textContent = name;
    kicker.textContent = [t('artist'), a.genreNames?.[0]].filter(Boolean).join(' · ');
    if (a.artwork) {
      if (!seed.artwork) photo.replaceChildren(artBox(a.artwork, name, 320, '', true));
      hero.querySelector('.nx-hero-bg').style.backgroundImage = `url("${artUrl(a.artwork, 120)}")`;
    }
    const views = d.views || {};
    const more = (key, labelKey) => () => go({ name: 'artistMore', id: view.id, artist: name, key, labelKey });

    // Dernière sortie (à gauche) + titres populaires (5, à droite).
    const latest = views['latest-release']?.data?.[0];
    if (latest) topRow.prepend(h('section', { class: 'nx-section' }, h('h2', { textContent: t('latestRelease') }), topCard(latest, 'release')));
    else topRow.classList.add('nx-artist-top--single');
    top = views['top-songs']?.data || [];
    list.append(top.slice(0, latest ? 5 : 10));
    if (!top.length) list.empty(t('noSongs'));
    if (top.length > 5 || views['top-songs']?.next) topRow.lastElementChild.querySelector('h2').append(moreBtn(more('top-songs', 'topSongs')));

    // Albums, singles et EP, live, compilations, apparitions, playlists, artistes similaires.
    const blocks = [];
    for (const [key, labelKey, ctx] of ARTIST_SECTIONS) {
      const items = views[key]?.data || [];
      if (!items.length) continue;
      const s = section(t(labelKey), h('div', { class: 'nx-shelf' }, items.map((x, i) => card(toItem(x, ctx), i < 6))));
      if (items.length > 6 || views[key]?.next) s.querySelector('h2').append(moreBtn(more(key, labelKey)));
      blocks.push(s);
    }
    sections.replaceChildren(...(blocks.length ? blocks : [h('div', { class: 'nx-empty nx-empty--small', textContent: t('noReleases') })]));
  },

  // « Tout voir » d'une section d'artiste : grille (ou liste de titres) chargée page par page.
  async artistMore(view, alive) {
    const isSongs = view.key === 'top-songs';
    const ctx = (ARTIST_SECTIONS.find(([k]) => k === view.key) || [])[2];
    main.append(h('header', { class: 'nx-head' }, h('div', null,
      h('div', { class: 'nx-kicker' }, link(view.artist, () => back(), t('backTo', view.artist))),
      h('h1', { textContent: t(view.labelKey) }))));
    let items = [];
    const list = isSongs ? trackList({ onPlay: (i) => playWith([{ songs: items.map((x) => x.id), startWith: i }]) }) : null;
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
      if (isSongs) list.empty(t('noSongs'));
      else grid.replaceChildren(h('div', { class: 'nx-empty nx-empty--small', textContent: t('nothingHere') }));
    }
  },

  // Page « tous les résultats » : filtres, meilleur résultat + titres, puis rangées qui défilent.
  async search(view, alive) {
    const term = view.term;
    const filter = view.filter || 'all';
    const FILTERS = [['all', 'fAll'], ['songs', 'fSongs'], ['artists', 'fArtists'], ['albums', 'fAlbums'], ['playlists', 'fPlaylists'], ['library', 'fLibrary']];
    const body = h('div', { class: 'nx-search-body' }, h('div', { class: 'nx-tracks' }, skeletonRows(6)));
    main.append(
      h('header', { class: 'nx-head nx-head--search' }, h('div', null,
        h('div', { class: 'nx-kicker', textContent: t('searchKicker') }),
        h('h1', { textContent: t('quote', term) }))),
      h('div', { class: 'nx-chips' }, FILTERS.map(([id, labelKey]) => h('button', {
        class: `nx-chip${id === filter ? ' on' : ''}`, textContent: t(labelKey),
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
          top ? h('section', { class: 'nx-section' }, h('h2', { textContent: t('topResult') }), topCard(top)) : null,
          songs.length ? h('section', { class: 'nx-section' }, h('h2', { textContent: t('fSongs') }), songList(songs.slice(0, 5))) : null));
      }
      if (mine.length) out.push(section(t('yourPlaylists'), shelf(mine)));
      for (const [key, labelKey] of [['artists', 'fArtists'], ['albums', 'fAlbums'], ['playlists', 'fPlaylists']]) {
        const list = res[key]?.data || [];
        if (list.length) out.push(section(t(labelKey), shelf(list)));
      }
      const libSongs = lres['library-songs']?.data || [];
      if (libSongs.length) out.push(section(t('inLibrary'), songList(libSongs)));
    } else if (filter === 'library') {
      if (mine.length) out.push(section(t('fPlaylists'), grid(mine)));
      const albums = lres['library-albums']?.data || [];
      if (albums.length) out.push(section(t('fAlbums'), grid(albums)));
      const libSongs = lres['library-songs']?.data || [];
      if (libSongs.length) out.push(section(t('fSongs'), songList(libSongs)));
    } else if (filter === 'songs') {
      if (songs.length) out.push(songList(songs));
    } else {
      const list = res[filter]?.data || [];
      if (list.length) out.push(grid(list));
    }
    body.replaceChildren(...(out.length ? out : [h('div', { class: 'nx-empty nx-empty--small', textContent: t('noResults') })]));
  },
};

// ctx 'release' : dernière sortie d'un artiste → date de sortie complète à la place de l'artiste.
const topCard = (r, ctx) => {
  const it = toItem(r, ctx);
  const a = r.attributes || {};
  const pill = r.type.includes('album') ? releaseKind(a) : kindLabel(r.type);
  const sub = ctx === 'release' && a.releaseDate ? t('releasedOn', fmtDate(a.releaseDate)) : it.sub;
  return h('div', {
    class: `nx-top-card${it.round ? ' nx-top-card--round' : ''}`, tabIndex: 0,
    onclick: () => open(it), oncontextmenu: (e) => openMenu(e, itemMenu(it)),
  },
    artBox(it.artwork, it.name, 128, 'nx-top-art', true),
    h('div', { class: 'nx-top-name', textContent: it.name, title: it.name }),
    h('div', { class: 'nx-top-sub' }, h('b', { class: 'nx-pill', textContent: pill }), sub ? h('span', { textContent: sub }) : null),
    h('button', { class: 'nx-card-play', title: t('play'), onclick: (e) => { e.stopPropagation(); playItem(it); } }, icon('play')));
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
    if (isSong) toast(t('nowPlaying', it.name));
  };
  const el = h('div', {
    class: 'nx-pop-item',
    onmousedown: (e) => e.preventDefault(), // garde le focus dans la barre de recherche
    onclick: activate,
    oncontextmenu: (e) => openMenu(e, itemMenu(it)),
    onmouseenter: () => setPopIndex(popItems.indexOf(el)),
  },
  h('div', { class: `nx-pop-art${it.round ? ' round' : ''}` }, artBox(it.artwork, it.name, 48, '', true)),
  h('div', { class: 'nx-pop-text' },
    h('div', { class: 'nx-pop-name', textContent: it.name }),
    h('div', { class: 'nx-pop-sub', textContent: [r.type.includes('album') ? releaseKind(r.attributes || {}) : kindLabel(r.type), it.sub].filter(Boolean).join(' · ') })),
  isSong ? h('span', { class: 'nx-pop-hint', title: t('play') }, icon('play')) : null);
  el.activate = activate;
  return el;
};

const renderPop = (term, res, mine) => {
  const top = res.topResults?.data?.slice(0, 2) || [];
  const fresh = (list) => list.filter((x) => !top.some((y) => y.id === x.id));
  const groups = [
    [t('yourPlaylists'), mine.slice(0, 3)],
    [t('topResults'), top],
    [t('fSongs'), fresh(res.songs?.data || []).slice(0, 4)],
    [t('fArtists'), fresh(res.artists?.data || []).slice(0, 3)],
    [t('fAlbums'), fresh(res.albums?.data || []).slice(0, 3)],
    [t('fPlaylists'), fresh(res.playlists?.data || []).slice(0, 2)],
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
  if (!groups.length) kids.push(h('div', { class: 'nx-pop-empty', textContent: t('noResultsShort') }));
  kids.push(h('button', { class: 'nx-pop-all', onmousedown: (e) => e.preventDefault(), onclick: showAllResults },
    icon('search'), t('showAll', term)));
  pop.replaceChildren(...kids);
  popIndex = -1;
};

const runPop = async () => {
  const term = searchInput.value.trim();
  if (term.length < 2 || !mk) { closePop(); return; }
  const my = ++popToken;
  const mine = mk.isAuthorized ? (libraryPlaylistsCache || []).filter((p) => norm(p.attributes?.name).includes(norm(term))) : [];
  if (!popIsOpen()) {
    pop.replaceChildren(h('div', { class: 'nx-pop-empty', textContent: t('searching') }));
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

// ------------------------------------------------------------------ changement de langue (à la volée)
launcher.on('launcher:lang', (lang) => {
  if ((lang !== 'fr' && lang !== 'en') || lang === LANG) return;
  LANG = lang;
  applyChromeText();
  closePop();
  if (current) render(current);
});

// ------------------------------------------------------------------ clavier et souris
const typing = (e) => {
  const el = e.target;
  return el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
};
window.addEventListener('keydown', (e) => {
  if (e.key === 'F7') {
    e.preventDefault();
    setActive(!document.documentElement.classList.contains('nx-on'));
    return;
  }
  if (!document.documentElement.classList.contains('nx-on')) return;
  // Échap ferme d'abord le menu clic droit ou les crédits.
  if (e.key === 'Escape' && (menuIsOpen() || creditsEl.classList.contains('on'))) {
    e.preventDefault();
    e.stopImmediatePropagation();
    closeMenu();
    closeCredits();
    return;
  }
  if (typing(e)) return;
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
  app.append(pop, picker, menuEl, creditsEl);
  document.body.append(app, appleReturn);
  // Pas de menu du navigateur (Retour, Recharger…) dans Nova, sauf dans les champs de texte.
  app.addEventListener('contextmenu', (e) => { if (!typing(e)) e.preventDefault(); });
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
