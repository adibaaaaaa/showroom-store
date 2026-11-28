/* Store admin: products, runway looks, stories, settings. Saves to this browser; export to publish. */
(async function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  await Store.load();
  const D = Store.data;

  const toastEl = $('[data-toast]'); let tt;
  const toast = (m) => { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('show'), 2400); };
  const saveState = $('[data-save-state]');
  function showState() { saveState.textContent = Store.isLocal ? 'Local changes saved in this browser' : 'Showing published store.json'; }
  let saveT;
  async function save(msg) {
    try { await Store.save(); showState(); if (msg) toast(msg); }
    catch (e) { console.error(e); toast('Could not save — browser storage may be full or blocked'); }
  }
  function brand() { $$('[data-brand]').forEach(el => el.textContent = D.settings.brand); }
  brand(); showState();

  /* ---------- tabs ---------- */
  $('.admin-tabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('.admin-tabs button').forEach(x => x.classList.toggle('active', x === b));
    $$('.tab-pane').forEach(p => p.hidden = p.dataset.pane !== b.dataset.tab);
  });

  /* =========================================================
     Image processing: resize, optional background removal, crop
     ========================================================= */
  const busy = $('[data-busy]');
  function loadImg(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file); const im = new Image();
      im.onload = () => { res(im); URL.revokeObjectURL(url); }; im.onerror = rej; im.src = url;
    });
  }
  // Flood-fill the backdrop from the image edges (works for plain/light studio backgrounds).
  function removeBackground(ctx, w, h) {
    const img = ctx.getImageData(0, 0, w, h), d = img.data;
    const samples = [];
    const pick = (x, y) => { const i = (y * w + x) * 4; samples.push([d[i], d[i + 1], d[i + 2]]); };
    for (let x = 0; x < w; x += Math.max(1, w >> 5)) { pick(x, 0); pick(x, h - 1); }
    for (let y = 0; y < h; y += Math.max(1, h >> 5)) { pick(0, y); pick(w - 1, y); }
    samples.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
    const bg = samples[Math.floor(samples.length / 2)];
    const tol = 38, tol2 = tol * tol;
    const dist = (i) => { const r = d[i] - bg[0], g = d[i + 1] - bg[1], b = d[i + 2] - bg[2]; return r * r + g * g + b * b; };
    const seen = new Uint8Array(w * h); const stack = [];
    for (let x = 0; x < w; x++) { stack.push(x, (h - 1) * w + x); }
    for (let y = 0; y < h; y++) { stack.push(y * w, y * w + w - 1); }
    while (stack.length) {
      const p = stack.pop(); if (seen[p]) continue; seen[p] = 1;
      const i = p * 4; const dd = dist(i);
      if (dd > tol2) continue;
      d[i + 3] = dd > tol2 * 0.45 ? Math.round(255 * (dd / tol2)) : 0;
      const x = p % w, y = (p / w) | 0;
      if (x > 0) stack.push(p - 1); if (x < w - 1) stack.push(p + 1);
      if (y > 0) stack.push(p - w); if (y < h - 1) stack.push(p + w);
    }
    ctx.putImageData(img, 0, 0);
  }
  function cropToContent(cv) {
    const ctx = cv.getContext('2d'), { width: w, height: h } = cv;
    const d = ctx.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return cv;
    const pad = 4; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
    const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
    out.getContext('2d').drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }
  async function processImage(file, { removeBg = false, max = 1100, keepRatioJpeg = false } = {}) {
    busy.hidden = false;
    try {
      const im = await loadImg(file);
      const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      let cv = document.createElement('canvas');
      cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(im, 0, 0, cv.width, cv.height);
      if (removeBg) { await new Promise(r => setTimeout(r, 30)); removeBackground(ctx, cv.width, cv.height); cv = cropToContent(cv); }
      if (keepRatioJpeg) return cv.toDataURL('image/jpeg', 0.84);
      let url = cv.toDataURL('image/webp', 0.86);
      if (!url.startsWith('data:image/webp')) url = cv.toDataURL('image/png');
      return url;
    } finally { busy.hidden = true; }
  }

  /* =========================================================
     PRODUCTS
     ========================================================= */
  const plist = $('[data-plist]');
  function renderProducts() {
    $('[data-product-count]').textContent = D.products.length;
    $('[data-cats]').innerHTML = [...new Set(D.products.map(p => p.category).filter(Boolean))].map(c => `<option value="${esc(c)}">`).join('');
    plist.innerHTML = D.products.map((p, i) => `
      <div class="prow" draggable="true" data-i="${i}">
        <span class="grip" title="Drag to reorder">⋮⋮</span>
        <img src="${esc(p.front)}" alt="">
        <div class="pinfo"><strong>${esc(p.name)}</strong><small>${esc(p.category || '—')} · ${esc(p.sizes.join(' / '))}</small></div>
        <span class="pprice">${Store.money(p.price)}</span>
        <label class="switch ${p.side ? '' : 'off'}" title="${p.side ? 'Show on hang rail' : 'Add a side photo to hang it on the rail'}"><input type="checkbox" data-rail ${p.side && p.onRail !== false ? 'checked' : ''} ${p.side ? '' : 'disabled'}><span></span> Rail</label>
        <button class="btn-line sm" data-edit>Edit</button>
      </div>`).join('') || '<p class="empty">No products yet. Click “Add product”.</p>';
  }
  plist.addEventListener('change', e => {
    const r = e.target.closest('.prow'); if (!r || !e.target.matches('[data-rail]')) return;
    const p = D.products[+r.dataset.i];
    if (!p.side) { e.target.checked = false; return toast('Add a side photo first — only side-on pieces can hang on the rail'); }
    p.onRail = e.target.checked; save(e.target.checked ? 'Shown on hang rail' : 'Removed from hang rail');
  });
  plist.addEventListener('click', e => { const r = e.target.closest('.prow'); if (r && e.target.closest('[data-edit]')) openEditor(+r.dataset.i); });
  // drag reorder
  let dragI = null;
  plist.addEventListener('dragstart', e => { const r = e.target.closest('.prow'); if (r) { dragI = +r.dataset.i; r.classList.add('dragging'); } });
  plist.addEventListener('dragend', () => { $$('.prow', plist).forEach(r => r.classList.remove('dragging', 'over')); });
  plist.addEventListener('dragover', e => { e.preventDefault(); const r = e.target.closest('.prow'); $$('.prow', plist).forEach(x => x.classList.toggle('over', x === r)); });
  plist.addEventListener('drop', e => {
    e.preventDefault(); const r = e.target.closest('.prow'); if (!r || dragI === null) return;
    const to = +r.dataset.i; const [m] = D.products.splice(dragI, 1); D.products.splice(to, 0, m); dragI = null;
    renderProducts(); save('Order saved');
  });

  const editor = $('[data-editor]'), form = $('[data-product-form]');
  let editing = null, imgs = {};
  function openEditor(i) {
    editing = i;
    const p = i === null ? { name: '', price: '', category: '', sizes: ['S', 'M', 'L', 'XL'], colors: [{ name: 'Black', hex: '#141414' }], desc: '', onRail: true, front: '', back: '', side: '' } : D.products[i];
    $('[data-editor-title]').textContent = i === null ? 'Add product' : 'Edit product';
    form.name.value = p.name; form.price.value = p.price; form.category.value = p.category || '';
    form.sizes.value = p.sizes.join(', '); form.colors.value = p.colors.map(c => `${c.name} ${c.hex}`).join('\n');
    form.desc.value = p.desc || ''; form.onRail.checked = p.onRail !== false;
    imgs = { front: p.front, back: p.back, side: p.side || '' };
    $$('.img-slot', form).forEach(s => { const v = imgs[s.dataset.slot]; const im = $('img', s); im.src = v || ''; s.classList.toggle('has', !!v); });
    form.onRail.checked = !!imgs.side && p.onRail !== false; syncRailOption();
    $('[data-delete-product]').hidden = i === null;
    editor.hidden = false; requestAnimationFrame(() => editor.classList.add('open'));
  }
  function closeEditor() { editor.classList.remove('open'); setTimeout(() => editor.hidden = true, 250); }
  $$('[data-close-editor]').forEach(b => b.addEventListener('click', closeEditor));
  $('[data-new-product]').addEventListener('click', () => openEditor(null));
  $$('.img-slot input', form).forEach(inp => inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return;
    const slot = inp.closest('.img-slot');
    const url = await processImage(f, { removeBg: $('[data-remove-bg]').checked });
    imgs[slot.dataset.slot] = url; $('img', slot).src = url; slot.classList.add('has'); inp.value = '';
    if (slot.dataset.slot === 'side') { form.onRail.checked = true; syncRailOption(); }
  }));
  // the rail only takes pieces with a side photo
  const railNote = $('[data-rail-note]');
  function syncRailOption() {
    const ok = !!imgs.side;
    form.onRail.disabled = !ok; if (!ok) form.onRail.checked = false;
    form.onRail.closest('label').classList.toggle('off', !ok);
    railNote.hidden = ok;
  }
  form.addEventListener('click', e => {
    const b = e.target.closest('[data-rm-slot]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const slot = b.closest('.img-slot'); imgs[b.dataset.rmSlot] = '';
    $('img', slot).removeAttribute('src'); slot.classList.remove('has');
    if (b.dataset.rmSlot === 'side') syncRailOption();
  });
  function parseColors(txt) {
    return txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const m = l.match(/#([0-9a-f]{3}|[0-9a-f]{6})\b/i);
      return { name: l.replace(m ? m[0] : '', '').trim() || 'Default', hex: m ? m[0] : '#cccccc' };
    });
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!imgs.front) return toast('Please upload a front photo');
    const data = {
      name: form.name.value.trim(), price: Number(form.price.value) || 0, category: form.category.value.trim(),
      sizes: form.sizes.value.split(',').map(s => s.trim()).filter(Boolean), colors: parseColors(form.colors.value),
      desc: form.desc.value.trim(), onRail: form.onRail.checked && !!imgs.side, front: imgs.front, back: imgs.back || '', side: imgs.side || ''
    };
    if (!data.colors.length) data.colors = [{ name: 'Default', hex: '#cccccc' }];
    // keep per-colour photos (colourways) for colours that still exist
    if (editing !== null) {
      const old = D.products[editing].colors || [];
      data.colors = data.colors.map(c => { const o = old.find(x => x.name.toLowerCase() === c.name.toLowerCase()); return o && o.image ? Object.assign({}, o, c) : c; });
      // the first colour's photo is the one on the hanger — keep it in sync with the uploaded front/back
      if (data.colors[0].image) { data.colors[0].image = data.front; data.colors[0].back = data.back || data.colors[0].back || ''; data.colors[0].side = data.side; }
    }
    if (editing === null) D.products.unshift(Object.assign({ id: Store.uid('p') }, data));
    else Object.assign(D.products[editing], data);
    renderProducts(); renderLooks(); renderStories(); closeEditor(); await save('Product saved');
  });
  $('[data-delete-product]').addEventListener('click', async () => {
    const p = D.products[editing]; if (!confirm(`Delete “${p.name}”? It will also be removed from looks and stories.`)) return;
    D.products.splice(editing, 1);
    D.looks.forEach(l => l.pieces = l.pieces.filter(pc => pc.productId !== p.id));
    D.stories.forEach(s => { if (s.productId === p.id) s.productId = ''; });
    renderProducts(); renderLooks(); renderStories(); closeEditor(); await save('Product deleted');
  });

  /* =========================================================
     LOOKS
     ========================================================= */
  const looksEl = $('[data-looks]');
  let placing = null; // { li, pi }
  const productOptions = (sel) => `<option value="">Choose a product…</option>` + D.products.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)} — ${Store.money(p.price)}</option>`).join('');
  function renderLooks() {
    looksEl.innerHTML = D.looks.map((l, li) => `
      <div class="look-card" data-li="${li}">
        <div class="look-photo ${placing && placing.li === li ? 'placing' : ''}">
          ${l.image ? `<div class="lp-inner"><img src="${esc(l.image)}" alt="">${l.pieces.map((pc, pi) => `<span class="pin" style="left:${pc.x}%;top:${pc.y}%">${pi + 1}</span>`).join('')}</div>` : '<div class="lp-empty">No photo yet</div>'}
          <label class="btn-line sm upload">${l.image ? 'Replace photo' : 'Upload model photo'}<input type="file" accept="image/*" data-look-img hidden></label>
        </div>
        <div class="look-fields">
          <div class="row"><label>Look name<input value="${esc(l.name)}" data-look-name></label>
            <div class="move"><button class="btn-line sm" data-move="-1" title="Move earlier">&uarr;</button><button class="btn-line sm" data-move="1" title="Move later">&darr;</button></div></div>
          <label class="check"><input type="checkbox" data-look-rmbg checked> Remove background from uploaded photo</label>
          <div class="pieces">
            ${l.pieces.map((pc, pi) => `<div class="piece" data-pi="${pi}"><span class="pnum">${pi + 1}</span>
              <select data-piece-product>${productOptions(pc.productId)}</select>
              <button class="btn-line sm ${placing && placing.li === li && placing.pi === pi ? 'active' : ''}" data-place title="Click, then click the photo">📍 Place</button>
              <button class="btn-line sm danger" data-rm-piece>&times;</button></div>`).join('')}
          </div>
          <div class="look-foot"><button class="btn-line sm" data-add-piece>+ Add piece</button><button class="btn-line sm danger" data-del-look>Delete look</button></div>
        </div>
      </div>`).join('') || '<p class="empty">No looks yet. Click “Add look”.</p>';
  }
  $('[data-new-look]').addEventListener('click', () => { D.looks.push({ id: Store.uid('look'), name: 'New look', image: '', pieces: [] }); renderLooks(); save(); looksEl.lastElementChild.scrollIntoView({ behavior: 'smooth' }); });
  looksEl.addEventListener('input', e => {
    const c = e.target.closest('.look-card'); if (!c) return; const l = D.looks[+c.dataset.li];
    if (e.target.matches('[data-look-name]')) { l.name = e.target.value; clearTimeout(saveT); saveT = setTimeout(() => save(), 500); }
  });
  looksEl.addEventListener('change', async e => {
    const c = e.target.closest('.look-card'); if (!c) return; const li = +c.dataset.li, l = D.looks[li];
    if (e.target.matches('[data-look-img]')) {
      const f = e.target.files[0]; if (!f) return;
      l.image = await processImage(f, { removeBg: $('[data-look-rmbg]', c).checked, max: 1300 });
      renderLooks(); save('Photo saved — now place the hotspots');
    }
    if (e.target.matches('[data-piece-product]')) { l.pieces[+e.target.closest('.piece').dataset.pi].productId = e.target.value; save('Piece updated'); }
  });
  looksEl.addEventListener('click', e => {
    const c = e.target.closest('.look-card'); if (!c) return; const li = +c.dataset.li, l = D.looks[li];
    const piece = e.target.closest('.piece'); const pi = piece ? +piece.dataset.pi : null;
    if (e.target.closest('[data-add-piece]')) { l.pieces.push({ productId: '', x: 50, y: 30 + l.pieces.length * 20 }); renderLooks(); save(); }
    else if (e.target.closest('[data-rm-piece]')) { l.pieces.splice(pi, 1); placing = null; renderLooks(); save(); }
    else if (e.target.closest('[data-place]')) { placing = placing && placing.li === li && placing.pi === pi ? null : { li, pi }; renderLooks(); if (placing) toast('Now click on the photo where this piece is'); }
    else if (e.target.closest('[data-del-look]')) { if (confirm(`Delete look “${l.name}”?`)) { D.looks.splice(li, 1); placing = null; renderLooks(); save('Look deleted'); } }
    else if (e.target.closest('[data-move]')) { const to = li + +e.target.closest('[data-move]').dataset.move; if (to < 0 || to >= D.looks.length) return; D.looks.splice(to, 0, D.looks.splice(li, 1)[0]); renderLooks(); save(); }
    else if (placing && placing.li === li && e.target.closest('.lp-inner')) {
      const r = $('.lp-inner img', c).getBoundingClientRect();
      const pc = l.pieces[placing.pi];
      pc.x = Math.round(Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)) * 10) / 10;
      pc.y = Math.round(Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100)) * 10) / 10;
      placing = null; renderLooks(); save('Hotspot placed');
    }
  });

  /* =========================================================
     STORIES
     ========================================================= */
  const stEl = $('[data-stories-admin]');
  function renderStories() {
    stEl.innerHTML = D.stories.map((s, i) => `
      <div class="story-card" data-si="${i}">
        <label class="story-img">${s.image ? `<img src="${esc(s.image)}" alt="">` : '<span>Upload photo</span>'}<input type="file" accept="image/*" data-story-img hidden></label>
        <label>Title<input value="${esc(s.title)}" data-story-title></label>
        <label>Linked product<select data-story-product>${productOptions(s.productId)}</select></label>
        <button class="btn-line sm danger" data-del-story>Delete</button>
      </div>`).join('') || '<p class="empty">No stories yet.</p>';
  }
  $('[data-new-story]').addEventListener('click', () => { D.stories.push({ id: Store.uid('story'), title: 'New', image: '', productId: '' }); renderStories(); save(); });
  stEl.addEventListener('input', e => { const c = e.target.closest('.story-card'); if (c && e.target.matches('[data-story-title]')) { D.stories[+c.dataset.si].title = e.target.value; clearTimeout(saveT); saveT = setTimeout(() => save(), 500); } });
  stEl.addEventListener('change', async e => {
    const c = e.target.closest('.story-card'); if (!c) return; const s = D.stories[+c.dataset.si];
    if (e.target.matches('[data-story-img]')) { const f = e.target.files[0]; if (!f) return; s.image = await processImage(f, { max: 1280, keepRatioJpeg: true }); renderStories(); save('Story photo saved'); }
    if (e.target.matches('[data-story-product]')) { s.productId = e.target.value; save('Story updated'); }
  });
  stEl.addEventListener('click', e => { const c = e.target.closest('.story-card'); if (c && e.target.closest('[data-del-story]')) { D.stories.splice(+c.dataset.si, 1); renderStories(); save('Story deleted'); } });

  /* =========================================================
     SETTINGS
     ========================================================= */
  const sf = $('[data-settings]');
  for (const el of sf.elements) { if (!el.name) continue; if (el.type === 'checkbox') el.checked = !!D.settings[el.name]; else el.value = D.settings[el.name] ?? ''; }
  sf.addEventListener('input', e => {
    const el = e.target; if (!el.name) return;
    D.settings[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value) : el.value;
    brand(); clearTimeout(saveT); saveT = setTimeout(() => { save('Settings saved'); renderProducts(); }, 500);
  });

  /* =========================================================
     Export / import / reset
     ========================================================= */
  $('[data-export]').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'store.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('store.json downloaded — replace data/store.json on your site to publish');
  });
  $('[data-import]').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text()); if (!Array.isArray(j.products)) throw new Error('bad');
      Object.assign(D, j); await save('Imported'); location.reload();
    } catch (err) { toast('That file is not a valid store.json'); }
  });
  $('[data-reset]').addEventListener('click', async () => {
    if (!confirm('Discard all changes saved in this browser and go back to the published data/store.json? Export first if you want to keep them.')) return;
    await Store.reset(); location.reload();
  });

  renderProducts(); renderLooks(); renderStories();
})();
