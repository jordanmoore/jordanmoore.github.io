const light = document.querySelector('.panel');
const embedded = window.parent !== window;
const glance = embedded && location.hash.match(/^#glance-(light|dark)$/);
const setTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
  light.dataset.theme = theme;
};
if (light && glance) {
  document.documentElement.classList.add('glance');
  setTheme(glance[1]);
  const notes = {};
  for (const dt of document.querySelectorAll('.notes dt')) notes[dt.textContent] = dt.nextElementSibling.textContent;
  parent.postMessage({ piece: { name: document.querySelector('h2').textContent, intro: document.querySelector('.intro').textContent, notes } }, '*');
  addEventListener('message', (e) => {
    if (e.source === parent && /^(light|dark)$/.test(e.data.theme)) setTheme(e.data.theme);
  });
} else if (light) {
  const dark = light.cloneNode(true);
  dark.dataset.theme = 'dark';
  for (const name of ['id', 'for', 'name', 'aria-describedby', 'aria-controls']) {
    for (const el of dark.querySelectorAll(`[${name}]`)) el.setAttribute(name, `${el.getAttribute(name)}-dark`);
  }
  light.after(dark);
}
if (light && !embedded) {
  const back = document.createElement('p');
  back.className = 'back';
  back.innerHTML = '<a href="./">House Style</a>';
  document.body.prepend(back);
}
if (embedded) {
  document.documentElement.classList.add('embedded');
  const send = () => parent.postMessage({ pieceHeight: Math.ceil(document.body.getBoundingClientRect().height) }, '*');
  send();
  addEventListener('load', send);
  new ResizeObserver(send).observe(document.body);
}
addEventListener('message', (e) => {
  const frame = [...document.querySelectorAll('iframe.piece')].find((f) => f.contentWindow === e.source);
  if (frame && e.data.pieceHeight) frame.style.height = e.data.pieceHeight + 'px';
});

for (const block of document.querySelectorAll('.code pre')) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Copy';
  button.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(block.textContent); button.textContent = 'Copied'; } catch { button.textContent = 'Could not copy'; }
    setTimeout(() => { button.textContent = 'Copy'; }, 1600);
  });
  block.previousElementSibling.append(button);
}
