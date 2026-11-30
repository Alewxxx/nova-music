// Pont WebView2 <-> page (injecté avant runtime.js, uniquement sur apple.com).
// Expose window.__launcherBridge { emit, on } et applique les styles envoyés par le launcher
// (plugins + thème + custom.css), toujours placés en dernier dans <head> pour passer devant ceux d'Apple.
(() => {
  const wv = window.chrome && window.chrome.webview;
  if (!wv || window.__launcherBridge) return;

  const STYLE_ID = 'launcher-styles';
  let css = '';
  let observer = null;

  const ensureStyles = () => {
    const parent = document.head || document.documentElement;
    if (!parent) return;
    let el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
    }
    if (el.textContent !== css) el.textContent = css;
    if (el.parentNode !== parent || parent.lastElementChild !== el) parent.appendChild(el);
    if (!observer && document.head) {
      observer = new MutationObserver(() => {
        const head = document.head;
        const style = document.getElementById(STYLE_ID);
        if (head && style && head.lastElementChild !== style) head.appendChild(style);
      });
      observer.observe(document.head, { childList: true });
    }
  };
  document.addEventListener('DOMContentLoaded', ensureStyles);
  window.addEventListener('load', ensureStyles);

  let handler = null;
  wv.addEventListener('message', (e) => {
    const msg = e.data;
    if (!msg || typeof msg.event !== 'string') return;
    if (msg.event === 'launcher:styles') {
      css = String(msg.data || '');
      ensureStyles();
      return;
    }
    if (!handler) return;
    try { handler(msg.event, msg.data); } catch (err) { console.error('[launcher]', err); }
  });

  const emit = (event, data) => {
    if (typeof event !== 'string' || event.length > 200) return;
    try {
      wv.postMessage({ event, data: data === undefined ? null : data });
    } catch (err) {
      console.error(`[launcher] données non transmissibles pour "${event}"`, err);
    }
  };

  Object.defineProperty(window, '__launcherBridge', {
    value: Object.freeze({
      emit,
      on(fn) { if (typeof fn === 'function' && !handler) handler = fn; },
    }),
  });

  emit('launcher:hello'); // le launcher répond avec les styles
})();
