// Vue Focus : une interface entièrement perso, construite par-dessus Apple Music.
// Elle n'utilise que l'API MusicKit d'Apple (lecture, pochette, progression, volume).
// Ouvrir / fermer : F9, le bouton rond en bas à droite, ou Échap pour fermer.

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const fmt = (sec) => {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

launcher.whenMusicKit().then((mk) => {
  const bg = el('div', { className: 'lf-bg' });
  const art = el('img', { className: 'lf-art', alt: '' });
  const title = el('div', { className: 'lf-title' });
  const artist = el('div', { className: 'lf-artist' });
  const bar = el('div', { className: 'lf-bar' });
  const progress = el('div', { className: 'lf-progress', title: 'Cliquer pour avancer' }, bar);
  const cur = el('span', { textContent: '0:00' });
  const dur = el('span', { textContent: '0:00' });
  const prev = el('button', { title: 'Précédent', textContent: '⏮' });
  const play = el('button', { className: 'lf-play', title: 'Lecture / Pause', textContent: '▶' });
  const next = el('button', { title: 'Suivant', textContent: '⏭' });
  const vol = el('input', { className: 'lf-vol', type: 'range', min: 0, max: 1, step: 0.01, title: 'Volume' });
  const close = el('button', { className: 'lf-close', title: 'Fermer (Échap)', textContent: '✕' });

  const root = el('div', { id: 'lf-focus' },
    bg,
    close,
    el('div', { className: 'lf-main' },
      art, title, artist, progress,
      el('div', { className: 'lf-times' }, cur, dur),
      el('div', { className: 'lf-controls' }, prev, play, next),
      vol,
    ),
  );
  const fab = el('button', { id: 'lf-fab', title: 'Vue Focus (F9)', textContent: '◎' });

  const render = () => {
    const info = launcher.nowPlaying();
    title.textContent = info?.title || 'Rien en lecture';
    artist.textContent = [info?.artist, info?.album].filter(Boolean).join(' — ');
    if (info?.artwork) {
      if (art.src !== info.artwork) art.src = info.artwork;
      bg.style.backgroundImage = `url("${info.artwork}")`;
    } else {
      art.removeAttribute('src');
      bg.style.backgroundImage = '';
    }
    play.textContent = mk.isPlaying ? '⏸' : '▶';
    vol.value = String(mk.volume ?? 1);
  };

  let timer = null;
  const tick = () => {
    const d = Number(mk.currentPlaybackDuration) || 0;
    const t = Number(mk.currentPlaybackTime) || 0;
    cur.textContent = fmt(t);
    dur.textContent = fmt(d);
    bar.style.width = d > 0 ? `${Math.min(100, (t / d) * 100)}%` : '0%';
  };

  const isOpen = () => root.classList.contains('open');
  const setOpen = (open) => {
    root.classList.toggle('open', open);
    clearInterval(timer);
    if (open) {
      render();
      tick();
      timer = setInterval(tick, 500);
    }
  };

  prev.onclick = () => mk.skipToPreviousItem();
  next.onclick = () => mk.skipToNextItem();
  play.onclick = () => (mk.isPlaying ? mk.pause() : mk.play());
  vol.oninput = () => { mk.volume = Number(vol.value); };
  progress.onclick = (e) => {
    const d = Number(mk.currentPlaybackDuration) || 0;
    if (!d) return;
    const r = progress.getBoundingClientRect();
    mk.seekToTime(((e.clientX - r.left) / r.width) * d);
  };
  close.onclick = () => setOpen(false);
  fab.onclick = () => setOpen(!isOpen());
  window.addEventListener('keydown', (e) => {
    if (e.key === 'F9') { e.preventDefault(); setOpen(!isOpen()); }
    else if (e.key === 'Escape' && isOpen()) setOpen(false);
  });

  mk.addEventListener('nowPlayingItemDidChange', render);
  mk.addEventListener('playbackStateDidChange', render);
  mk.addEventListener('playbackVolumeDidChange', () => { vol.value = String(mk.volume); });

  const mount = () => {
    if (!document.body) { requestAnimationFrame(mount); return; }
    document.body.append(root, fab);
    render();
  };
  mount();
});
