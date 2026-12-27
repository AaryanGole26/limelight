// The small cover that opens to the whole picture with a click. Used wherever the moving cover is shown.
export function poster(after, open) {
  const b = document.createElement('button'), pic = (c) => { const i = document.createElement('img'); i.className = c; i.alt = ''; i.draggable = false; return i; }, halo = pic('halo'), art = pic('pic'), root = document.documentElement.contains(document.body) ? document.body.classList : null;
  b.className = 'poster'; b.title = 'Open the cover'; b.setAttribute('aria-label', b.title); b.append(halo, art); b.addEventListener('click', (e) => { e.stopPropagation(); if (root.contains('shut')) open(); }); after.after(b); let url = '';
  return {
    /** mode: open, poster or off */
    show(mode, cover) { const none = !cover; if (cover && cover !== url) { url = cover; halo.src = art.src = cover; } root.toggle('shut', mode === 'poster' && !none); root.toggle('gone', mode === 'off'); b.tabIndex = mode === 'poster' ? 0 : -1; b.setAttribute('aria-hidden', mode !== 'poster'); },
    beat(v) { b.style.setProperty('--beat', v.toFixed(3)); },
  };
}
