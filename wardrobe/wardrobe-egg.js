// Put this script beside wardrobe.html and include it on the host page.
// Type "wardrobe", or activate an element with the data-wardrobe-open attribute.
// The viewer is loaded only when opened. Override the path with data-viewer.
(() => {
  const script = document.currentScript;
  if (!script || document.querySelector('dialog[data-jm-wardrobe]')) return;
  const viewerURL = new URL(script.dataset.viewer || 'wardrobe.html', script.src);
  const phrase = 'wardrobe';
  let keys = '', lastKey = 0, previousFocus;
  const dialog = document.createElement('dialog');
  dialog.dataset.jmWardrobe = '';
  dialog.setAttribute('aria-label', 'Jordan Moore’s wardrobe');
  dialog.style.cssText = 'border:0;padding:0;background:var(--jm-paper);color:var(--jm-ink);width:100%;height:100%;max-width:100%;max-height:100%;margin:0;box-sizing:border-box;overflow:hidden;';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close ×';
  close.setAttribute('aria-label', 'Close wardrobe');
  close.style.cssText = 'position:absolute;z-index:1;right:12px;top:8px;border:0;background:var(--jm-paper);color:var(--jm-ink);font:14px/1.4 system-ui;cursor:pointer;padding:10px 12px;';
  close.addEventListener('click', () => dialog.close());
  dialog.append(close);
  let frame;
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  function hostTheme() {
    for (const node of [document.documentElement, document.body].filter(Boolean)) {
      for (const value of [node.dataset.theme, node.dataset.colorScheme, node.dataset.mode]) {
        if (value === 'dark' || value === 'light') return value;
      }
      if (node.classList.contains('dark')) return 'dark';
      if (node.classList.contains('light')) return 'light';
      const scheme = getComputedStyle(node).colorScheme.replace(/^only /, '').trim();
      if (scheme === 'dark' || scheme === 'light') return scheme;
    }
    return systemDark.matches ? 'dark' : 'light';
  }
  function paint(theme) {
    dialog.style.setProperty('--jm-paper', theme === 'dark' ? '#101318' : '#fff');
    dialog.style.setProperty('--jm-ink', theme === 'dark' ? '#e4e6e9' : '#242520');
  }
  const localFile = viewerURL.protocol === 'file:';
  const targetOrigin = localFile ? '*' : viewerURL.origin;
  function syncHost() {
    frame?.contentWindow?.postMessage({type:'jm-wardrobe:host-theme', theme:hostTheme()}, targetOrigin);
  }
  const observer = new MutationObserver(syncHost);
  function openWardrobe() {
    if (dialog.open) return;
    previousFocus = document.activeElement;
    frame = document.createElement('iframe');
    frame.title = 'Wardrobe viewer';
    const url = new URL(viewerURL);
    const theme = hostTheme();
    url.searchParams.set('studioHost', theme);
    paint(theme);
    frame.src = url.href;
    frame.addEventListener('load', syncHost);
    frame.style.cssText = 'display:block;border:0;width:100%;height:100%;background:var(--jm-paper);';
    dialog.append(frame);
    for (const node of [document.documentElement, document.body].filter(Boolean)) {
      observer.observe(node, {attributes:true, attributeFilter:['data-theme','data-color-scheme','data-mode','class','style']});
    }
    systemDark.addEventListener('change', syncHost);
    dialog.showModal();
    close.focus({preventScroll:true});
  }
  dialog.addEventListener('close', () => {
    observer.disconnect();
    systemDark.removeEventListener('change', syncHost);
    frame?.remove();
    frame = undefined;
    keys = '';
    if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
  });
  window.addEventListener('message', event => {
    if (!dialog.open || event.source !== frame?.contentWindow) return;
    if (event.origin !== viewerURL.origin && !(localFile && event.origin === 'null')) return;
    if (event.data === 'jm-wardrobe:close') dialog.close();
    else if (event.data?.type === 'jm-wardrobe:lighting' && ['light','dark'].includes(event.data.theme)) paint(event.data.theme);
  });
  document.addEventListener('click', event => {
    if (event.target.closest?.('[data-wardrobe-open]')) {
      event.preventDefault();
      openWardrobe();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing ||
        event.repeat || event.target.isContentEditable || event.target.closest?.('input,textarea,select,[role="textbox"]')) {
      keys = '';
      return;
    }
    if (dialog.open) {
      if (!event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault();
        frame?.contentWindow?.postMessage({type:'jm-wardrobe:step', direction:event.key === 'ArrowRight' ? 1 : -1}, targetOrigin);
        return;
      }
      if (/^[1-5]$/.test(event.key) && frame?.contentWindow) {
        frame.contentWindow.postMessage({type:'jm-wardrobe:select', index:Number(event.key)-1}, targetOrigin);
      }
      return;
    }
    if (event.timeStamp - lastKey > 1800) keys = '';
    lastKey = event.timeStamp;
    keys = /^[a-z]$/i.test(event.key) ? (keys + event.key.toLowerCase()).slice(-phrase.length) : '';
    if (keys === phrase) { keys = ''; openWardrobe(); }
  });
  (document.body || document.documentElement).append(dialog);
})();
