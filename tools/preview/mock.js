// Fausses données pour l'aperçu hors ligne de Nova (tools/preview/index.html).
// Imite les réponses de l'API Apple Music utilisées par le plugin ; images : picsum.photos.
(() => {
  const art = (seed) => ({ url: `https://picsum.photos/seed/${encodeURIComponent(seed)}/{w}/{h}` });
  const pick = (arr, i) => arr[i % arr.length];
  const ARTISTS = ['Stromae', 'Angèle', 'Orelsan', 'Aya Nakamura', 'Daft Punk', 'Tove Lo'];
  const ALBUMS = ['Racine carrée', 'Brol', 'Civilisation', 'Nakamura', 'Discovery', 'Multitude'];
  const SONGS = ['Formidable', 'Papaoutai', 'Alors on danse', 'Balance ton quoi', 'La loi de Murphy', 'Basique', 'Djadja', 'One More Time', 'des fleurs', 'L\'enfer', 'Santé', 'Tous les mêmes'];

  const artist = (i) => ({ id: `ar${i}`, type: 'artists', attributes: { name: pick(ARTISTS, i), genreNames: ['Pop'], artwork: art(`ar${i}`) } });
  const album = (i) => ({
    id: `al${i}`, type: 'albums',
    attributes: {
      name: i % 4 === 3 ? `${pick(ALBUMS, i)} - Single` : pick(ALBUMS, i), artistName: pick(ARTISTS, i), artwork: art(`al${i}`),
      releaseDate: `20${10 + (i % 14)}-0${1 + (i % 9)}-1${i % 9}`, genreNames: ['Pop', 'Musique'], isSingle: i % 4 === 3,
      recordLabel: 'Mosaert Label', copyright: `℗ 20${10 + (i % 14)} Mosaert Label`, trackCount: 12,
    },
    relationships: { artists: { data: [{ id: `ar${i}`, type: 'artists' }] } },
  });
  const song = (i, lib = false) => ({
    id: lib ? `i.${i}` : `so${i}`, type: lib ? 'library-songs' : 'songs',
    attributes: {
      name: pick(SONGS, i), artistName: i % 5 === 0 ? `${pick(ARTISTS, i)} & ${pick(ARTISTS, i + 1)}` : pick(ARTISTS, i),
      albumName: pick(ALBUMS, i), artwork: art(`al${i % 6}`), durationInMillis: 150000 + (i * 7919) % 90000,
      trackNumber: (i % 12) + 1, contentRating: i % 3 === 0 ? 'explicit' : undefined,
      playParams: lib ? { id: `i.${i}`, catalogId: `so${i}` } : { id: `so${i}` },
    },
  });
  const playlist = (i, lib = false) => ({
    id: lib ? `p.${i}` : `pl${i}`, type: lib ? 'library-playlists' : 'playlists',
    attributes: {
      name: lib ? pick(['Chill du soir', 'Sport', 'Road trip', 'Rap FR', 'Focus', 'Années 2010', 'Soirée', 'Matin', 'Découvertes'], i) : `Le meilleur de ${pick(ARTISTS, i)}`,
      curatorName: lib ? undefined : 'Apple Music', artwork: lib && i % 3 === 0 ? undefined : art(`pl${i}`),
      lastModifiedDate: `2026-11-${10 + (i % 18)}T10:00:00Z`, description: { short: lib ? '' : 'Ses plus grands titres, réunis.' },
    },
  });
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const tracks = range(30, (i) => song(i, true));

  const route = (path, params = {}) => {
    const p = path.replace(/^\/v1\//, '');
    let m;
    if (p === 'me/library/playlists') return { data: range(9, (i) => playlist(i, true)) };
    if ((m = p.match(/^me\/library\/playlists\/([^/]+)\/tracks$/))) return { data: tracks };
    if ((m = p.match(/^me\/library\/playlists\/([^/]+)$/))) return { data: [playlist(Number(m[1].slice(2)) || 0, true)] };
    if (p === 'me/recent/played') return { data: [...range(4, album), ...range(4, (i) => playlist(i))] };
    if (p === 'me/library/search') return { results: { 'library-songs': { data: range(4, (i) => song(i + 3, true)) }, 'library-albums': { data: range(3, album) } } };
    if (p.endsWith('/search')) {
      const n = Number(params.limit) || 6;
      return { results: {
        topResults: { data: [artist(0), album(1)] },
        songs: { data: range(n, song) }, artists: { data: range(Math.min(n, 6), artist) },
        albums: { data: range(n, album) }, playlists: { data: range(Math.min(n, 6), (i) => playlist(i)) },
      } };
    }
    if ((m = p.match(/\/albums\/([^/]+)\/artists$/))) return { data: [artist(0)] };
    if ((m = p.match(/\/albums\/([^/]+)$/))) {
      const a = album(Number(m[1].slice(2)) || 0);
      a.relationships.tracks = { data: range(12, (i) => ({ ...song(i), attributes: { ...song(i).attributes, artwork: a.attributes.artwork, artistName: a.attributes.artistName } })) };
      return { data: [a] };
    }
    if ((m = p.match(/\/playlists\/([^/]+)$/))) {
      const pl = playlist(Number(m[1].slice(2)) || 0);
      pl.relationships = { tracks: { data: range(20, song) } };
      return { data: [pl] };
    }
    if ((m = p.match(/\/songs\/so(\d+)\/credits$/))) {
      const person = (name, roles) => ({ type: 'credit-artists', attributes: { name, roleNames: roles } });
      return { data: [
        { type: 'role-categories', attributes: { title: 'INTERPRÉTATION' }, relationships: { 'credit-artists': { data: [person(pick(ARTISTS, Number(m[1])), ['Chant'])] } } },
        { type: 'role-categories', attributes: { title: 'COMPOSITION ET PAROLES' }, relationships: { 'credit-artists': { data: [person('Paul Van Haver', ['Composition', 'Paroles']), person('Lionel Capouillez', ['Arrangement'])] } } },
        { type: 'role-categories', attributes: { title: 'PRODUCTION ET INGÉNIERIE AUDIO' }, relationships: { 'credit-artists': { data: [person('Lionel Capouillez', ['Ingénierie de mixage'])] } } },
      ] };
    }
    if (p.startsWith('me/ratings/')) throw Object.assign(new Error('Not found'), { status: 404 });
    if ((m = p.match(/\/songs\/so(\d+)\/artists$/))) {
      const i = Number(m[1]);
      return { data: i % 5 === 0 ? [artist(i), artist(i + 1)] : [artist(i)] };
    }
    if ((m = p.match(/\/songs\/so(\d+)\/albums$/))) return { data: [album(Number(m[1]) % 6)] };
    if ((m = p.match(/\/artists\/ar(\d+)\/view\/([a-z-]+)$/))) {
      const key = m[2];
      if (key === 'top-songs') return { data: range(25, song) };
      if (key === 'similar-artists') return { data: range(12, (i) => artist(i + 1)) };
      return { data: range(18, (i) => album(i + (key === 'singles' ? 3 : 0))) };
    }
    if ((m = p.match(/\/artists\/ar(\d+)$/))) {
      const a = artist(Number(m[1]));
      const singles = range(10, (i) => { const s = album(i * 4 + 3); s.attributes.artistName = a.attributes.name; return s; });
      a.views = {
        'top-songs': { data: range(10, song), next: '/v1/catalog/fr/artists/x/view/top-songs?offset=10' },
        'latest-release': { data: [singles[0]] },
        'full-albums': { data: range(3, album) },
        singles: { data: singles, next: '/v1/catalog/fr/artists/x/view/singles?offset=10' },
        'live-albums': { data: [] },
        'compilation-albums': { data: [] },
        'appears-on-albums': { data: range(2, (i) => { const x = album(i + 1); x.attributes.name = `Featuring ${i + 1} (feat. ${a.attributes.name}) - Single`; return x; }) },
        'featured-playlists': { data: range(3, (i) => playlist(i)) },
        'similar-artists': { data: range(8, (i) => artist(i + 1)), next: '/v1/catalog/fr/artists/x/view/similar-artists?offset=8' },
      };
      return { data: [a] };
    }
    console.warn('[mock] route inconnue', path, params);
    return { data: [] };
  };

  const listeners = {};
  window.mockCalls = []; // actions demandées (file d'attente, bibliothèque, favoris…) pour les tests
  const mk = {
    storefrontId: 'fr', isAuthorized: true, isPlaying: false, nowPlayingItem: null, shuffleMode: 0, volume: 1,
    addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
    play: async () => {}, pause: async () => {}, authorize: async () => {},
    setQueue: async (opts) => console.log('[mock] setQueue', opts),
    playNext: async (opts) => { window.mockCalls.push(['playNext', opts]); },
    playLater: async (opts) => { window.mockCalls.push(['playLater', opts]); },
    api: {
      music: async (path, params, options) => {
        await new Promise((r) => setTimeout(r, 120));
        const method = options?.fetchOptions?.method;
        if (method) { window.mockCalls.push([method, path, params, options.fetchOptions.body || null]); return { data: {} }; }
        return { data: route(path, params) };
      },
    },
  };
  // Langue : ?lang=en dans l'adresse, ou mockSetLang('en') dans la console pour changer à la volée.
  let lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'fr';
  const handlers = {};
  window.mockSetLang = (l) => { lang = l; (handlers['launcher:lang'] || []).forEach((fn) => fn(l)); };
  window.mockLauncher = {
    emit: (ev, data) => console.log('[mock] emit', ev, data),
    on: (ev, fn) => { (handlers[ev] ||= []).push(fn); return () => {}; },
    lang: () => lang,
    whenMusicKit: () => Promise.resolve(mk),
    getMusicKit: () => mk,
    nowPlaying: () => null,
    log: console.log,
  };
})();
