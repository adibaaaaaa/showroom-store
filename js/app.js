/* Storefront: hang rail, product turn view, runway, complete-the-look, stories, shop, cart. */
(async function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  await Store.load();
  Cart.load();
  const D = Store.data, S = D.settings;
  const money = (n) => Store.money(n);

  /* ---------- settings text ---------- */
  document.title = `${S.brand} — ${S.heroEyebrow}`;
  $$('[data-brand]').forEach(el => el.textContent = S.brand);
  $$('[data-setting]').forEach(el => { const v = S[el.dataset.setting]; if (v) el.textContent = v; });
  $$('[data-year]').forEach(el => el.textContent = new Date().getFullYear());

  const toastEl = $('[data-toast]');
  let toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  const hangerSVG = `<svg class="hook" viewBox="0 0 24 40" aria-hidden="true"><path d="M7.5 8.5a4.5 4.5 0 1 1 6 4.2c-1.1.4-1.5 1.1-1.5 2.1V40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

  /* =========================================================
     01 · HANG RAIL
     ========================================================= */
  const railProducts = D.products.filter(p => p.onRail !== false);
  const rail = $('[data-rail]');
  const railName = $('[data-rail-name]');
  /* Garments hang side-on like a real rack. Each one is a stack of image layers in 3D,
     which gives the fabric thickness when it is seen edge-on. Touch/hover turns it to face you. */
  const LAYERS = 18;
  const N = railProducts.length;
  rail.innerHTML = railProducts.map((p, i) => `
    <div class="hanger" role="button" tabindex="0" data-id="${p.id}"
         style="--i:${i};--z:${N - i};--d:${(i * 0.07).toFixed(2)}s;--sway:${(5.5 + (i * 7 % 5) * 0.6).toFixed(1)}s;--sd:${(-(i * 1.3) % 6).toFixed(1)}s;--tilt:${(i % 3 - 1) * 4 + 6}deg"
         aria-label="${esc(p.name)}, ${esc((p.colors[0] || {}).name || '')}, ${money(p.price)}">
      <div class="sway">
        ${hangerSVG}
        ${p.side ? `
        <div class="garment photo">
          <img class="side-img" src="${esc(p.side)}" alt="" draggable="false">
          <img class="face-img" src="${esc(p.front)}" alt="" draggable="false" loading="lazy">
        </div>` : `
        <div class="garment stack" style="--fabric:${esc((p.colors[0] || {}).hex || '#777')};--mask:url('${esc(p.front)}')">
          <img class="layer face" src="${esc(p.front)}" alt="" draggable="false">
          ${Array.from({ length: LAYERS }, (_, k) => `<span class="layer fill" style="--k:${k + 1}" aria-hidden="true"></span>`).join('')}
        </div>`}
        <span class="tag"><span>${esc(p.name)}</span><b>${money(p.price)}</b></span>
      </div>
    </div>`).join('');

  let fronted = null;
  function bringForward(h) {
    if (fronted === h) return;
    if (fronted) fronted.classList.remove('front');
    fronted = h;
    if (!h) { rail.classList.remove('has-front'); return; }
    rail.classList.add('has-front');
    h.classList.add('front');
    // little swing as it turns, like a real hanger
    h.classList.remove('swing'); void h.offsetWidth; h.classList.add('swing');
    railName.textContent = Store.product(h.dataset.id).name;
  }
  const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (canHover) {
    rail.addEventListener('pointerover', e => { const h = e.target.closest('.hanger'); if (h) bringForward(h); });
    rail.addEventListener('pointerleave', () => bringForward(null));
  }
  rail.addEventListener('click', e => {
    const h = e.target.closest('.hanger'); if (!h) return;
    // touch: first tap turns it to face you, second tap opens it
    if (h !== fronted) { bringForward(h); return; }
    openProduct(h.dataset.id);
  });
  rail.addEventListener('keydown', e => {
    const h = e.target.closest('.hanger'); if (!h) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openProduct(h.dataset.id); }
  });
  rail.addEventListener('focusin', e => { const h = e.target.closest('.hanger'); if (h) bringForward(h); });
  document.addEventListener('click', e => { if (!canHover && fronted && !e.target.closest('.rail')) bringForward(null); });
  railName.textContent = canHover ? 'Hover a piece to turn it' : 'Tap a piece to turn it';

  /* =========================================================
     PRODUCT MODAL — click a piece, turn it, pick a size
     ========================================================= */
  const modal = $('[data-modal]');
  const pm = {
    turn: $('[data-pm-turn]'), front: $('[data-pm-front]'), back: $('[data-pm-back]'),
    index: $('[data-pm-index]'), name: $('[data-pm-name]'), price: $('[data-pm-price]'),
    colors: $('[data-pm-colors]'), colorName: $('[data-pm-color-name]'), sizes: $('[data-pm-sizes]'),
    add: $('[data-pm-add]'), viewCart: $('.view-cart', modal), desc: $('[data-pm-desc]'), cat: $('[data-pm-cat]'), sides: $('[data-pm-sides]')
  };
  let cur = null;
  function openProduct(id) {
    const p = Store.product(id); if (!p) return;
    const list = railProducts.includes(p) ? railProducts : D.products;
    cur = { p, color: (p.colors[0] || {}).name || '', size: p.sizes[Math.min(1, p.sizes.length - 1)] || p.sizes[0] || '' };
    pm.index.textContent = `${String(list.indexOf(p) + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`;
    pm.name.textContent = p.name;
    pm.price.textContent = money(p.price);
    pm.front.alt = p.name + ' — front'; pm.back.alt = p.name + ' — back';
    pm.turn.classList.remove('turned');
    $$('button', pm.sides).forEach(b => b.classList.toggle('active', b.dataset.side === 'front'));
    pm.colors.innerHTML = p.colors.map(c => `<button class="swatch" title="${esc(c.name)}" data-color="${esc(c.name)}" style="--c:${esc(c.hex)}"></button>`).join('');
    pm.sizes.innerHTML = p.sizes.map(s => `<button class="size" data-size="${esc(s)}">${esc(s)}</button>`).join('');
    pm.desc.textContent = p.desc || '';
    pm.cat.textContent = p.category || p.name;
    syncOpts(); resetAdd();
    modal.hidden = false; document.body.classList.add('lock');
    requestAnimationFrame(() => modal.classList.add('open'));
  }
  function setImages(front, back) {
    pm.front.src = front; pm.back.src = back || front;
    pm.back.classList.toggle('mirror', !back);
  }
  function syncOpts() {
    const c = cur.p.colors.find(x => x.name === cur.color);
    if (c && c.image) setImages(c.image, c.back); else setImages(cur.p.front, cur.p.back);
    $$('.swatch', pm.colors).forEach(b => b.classList.toggle('active', b.dataset.color === cur.color));
    $$('.size', pm.sizes).forEach(b => b.classList.toggle('active', b.dataset.size === cur.size));
    pm.colorName.textContent = cur.color;
  }
  function resetAdd() { pm.add.textContent = 'Add to cart'; pm.add.classList.remove('added'); pm.viewCart.hidden = true; }
  function closeModal() {
    modal.classList.remove('open'); document.body.classList.remove('lock');
    setTimeout(() => modal.hidden = true, 250);
  }
  pm.sides.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', pm.sides).forEach(x => x.classList.toggle('active', x === b));
    pm.turn.classList.toggle('turned', b.dataset.side === 'back');
  });
  // drag / swipe to turn
  let dragX = null;
  pm.turn.addEventListener('pointerdown', e => { dragX = e.clientX; });
  window.addEventListener('pointerup', e => {
    if (dragX === null) return;
    if (Math.abs(e.clientX - dragX) > 40) { pm.turn.classList.toggle('turned'); const back = pm.turn.classList.contains('turned'); $$('button', pm.sides).forEach(x => x.classList.toggle('active', x.dataset.side === (back ? 'back' : 'front'))); }
    dragX = null;
  });
  pm.colors.addEventListener('click', e => { const b = e.target.closest('.swatch'); if (b) { cur.color = b.dataset.color; syncOpts(); resetAdd(); } });
  pm.sizes.addEventListener('click', e => { const b = e.target.closest('.size'); if (b) { cur.size = b.dataset.size; syncOpts(); resetAdd(); } });
  pm.add.addEventListener('click', () => {
    Cart.add({ productId: cur.p.id, color: cur.color, size: cur.size });
    pm.add.textContent = 'Added to cart'; pm.add.classList.add('added'); pm.viewCart.hidden = false;
    renderCart(); bumpCart();
  });
  $$('[data-close-modal]').forEach(el => el.addEventListener('click', closeModal));

  /* =========================================================
     02 · THE RUNWAY  +  03 · COMPLETE THE LOOK
     ========================================================= */
  const floor = $('[data-runway]');
  const tabs = $('[data-look-tabs]');
  const items = $('[data-look-items]');
  let active = 0, openPiece = null, timer = null, pieceSel = {};
  const looks = D.looks.filter(l => l.image);

  floor.innerHTML = looks.map((l, i) => `
    <div class="model" data-i="${i}">
      <div class="model-inner">
        <img src="${esc(l.image)}" alt="${esc(l.name)}" draggable="false">
        ${l.pieces.map((pc, j) => `<button class="hotspot" data-j="${j}" style="left:${pc.x}%;top:${pc.y}%" aria-label="${esc((Store.product(pc.productId) || {}).name)}"><span></span></button>`).join('')}
      </div>
    </div>`).join('');
  tabs.innerHTML = looks.map((l, i) => `<button class="look-tab" data-i="${i}"><span class="num">${String(i + 1).padStart(2, '0')}</span><span class="lname">${esc(l.name)}</span><span class="bar"><i></i></span></button>`).join('');

  function layoutRunway() {
    const n = looks.length;
    $$('.model', floor).forEach(m => {
      const i = +m.dataset.i;
      let off = i - active;
      if (off > n / 2) off -= n; if (off < -n / 2) off += n;
      const abs = Math.abs(off);
      const spread = floor.clientWidth * (floor.clientWidth < 560 ? 0.3 : 0.2);
      m.style.setProperty('--x', `${Math.round(off * spread)}px`);
      m.style.setProperty('--s', abs === 0 ? 1 : Math.max(0.7, 0.9 - abs * 0.06));
      m.style.setProperty('--blur', abs === 0 ? '0px' : `${Math.min(abs * 1.6, 4)}px`);
      m.style.setProperty('--o', abs > 2 ? 0 : abs === 0 ? 1 : 0.88 - abs * 0.12);
      m.style.zIndex = 10 - abs;
      m.classList.toggle('active', abs === 0);
    });
    $$('.look-tab', tabs).forEach(t => t.classList.toggle('active', +t.dataset.i === active));
  }
  function setLook(i, user) {
    if (!looks.length) return;
    active = (i + looks.length) % looks.length;
    openPiece = null;
    layoutRunway(); renderLook();
    if (user) stopAuto(); else restartBar();
  }
  function lookPieces(l) { return l.pieces.map(pc => Store.product(pc.productId)).filter(Boolean); }
  function selFor(p) {
    if (!pieceSel[p.id]) pieceSel[p.id] = { color: (p.colors[0] || {}).name || '', size: p.sizes[Math.min(1, p.sizes.length - 1)] || '' };
    return pieceSel[p.id];
  }
  function renderLook() {
    const l = looks[active]; if (!l) return;
    const ps = lookPieces(l);
    $('[data-look-count]').textContent = `${ps.length} piece${ps.length === 1 ? '' : 's'}`;
    items.innerHTML = ps.map((p, j) => {
      const s = selFor(p), open = openPiece === j;
      return `<div class="look-item ${open ? 'open' : ''}" data-j="${j}">
        <div class="li-row">
          <img src="${esc(p.front)}" alt="">
          <div class="li-text"><strong>${esc(p.name)}</strong><span>${money(p.price)}</span></div>
          <button class="li-toggle" aria-label="${open ? 'Close' : 'Choose options'}">${open ? '&times;' : '+'}</button>
        </div>
        ${open ? `<div class="li-opts">
          <div class="opt-label">Color: <span>${esc(s.color)}</span></div>
          <div class="swatches">${p.colors.map(c => `<button class="swatch ${c.name === s.color ? 'active' : ''}" data-color="${esc(c.name)}" style="--c:${esc(c.hex)}" title="${esc(c.name)}"></button>`).join('')}</div>
          <div class="opt-label">Size</div>
          <div class="sizes">${p.sizes.map(z => `<button class="size ${z === s.size ? 'active' : ''}" data-size="${esc(z)}">${esc(z)}</button>`).join('')}</div>
          <button class="btn-dark wide" data-add-piece>Add to bag</button>
        </div>` : ''}
      </div>`;
    }).join('');
    const sum = ps.reduce((a, p) => a + p.price, 0);
    const pct = Number(S.bundleDiscount) || 0;
    $('[data-bundle-note]').textContent = pct ? `Bundle all ${ps.length} and save ${pct}%` : `All ${ps.length} pieces`;
    $('[data-bundle-old]').textContent = pct ? money(sum) : '';
    $('[data-bundle-new]').textContent = money(sum * (1 - pct / 100));
    $$('.hotspot').forEach(h => h.classList.remove('on'));
    if (openPiece !== null) { const h = $(`.model[data-i="${active}"] .hotspot[data-j="${openPiece}"]`); if (h) h.classList.add('on'); }
  }
  items.addEventListener('click', e => {
    const it = e.target.closest('.look-item'); if (!it) return;
    stopAuto();
    const j = +it.dataset.j, p = lookPieces(looks[active])[j], s = selFor(p);
    const sw = e.target.closest('.swatch'), sz = e.target.closest('.size');
    if (sw) { s.color = sw.dataset.color; return renderLook(); }
    if (sz) { s.size = sz.dataset.size; return renderLook(); }
    if (e.target.closest('[data-add-piece]')) {
      Cart.add({ productId: p.id, color: s.color, size: s.size });
      renderCart(); bumpCart(); toast(`${p.name} added to bag`);
      openPiece = null; return renderLook();
    }
    if (e.target.closest('.li-row')) { openPiece = openPiece === j ? null : j; renderLook(); }
  });
  floor.addEventListener('click', e => {
    const h = e.target.closest('.hotspot');
    const m = e.target.closest('.model');
    if (!m) return;
    if (+m.dataset.i !== active) return setLook(+m.dataset.i, true);
    if (h) { stopAuto(); openPiece = +h.dataset.j; renderLook(); const el = $(`.look-item[data-j="${openPiece}"]`); el && el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  });
  $('[data-add-look]').addEventListener('click', () => {
    const l = looks[active]; if (!l) return;
    lookPieces(l).forEach(p => { const s = selFor(p); Cart.add({ productId: p.id, color: s.color, size: s.size, lookId: l.id }); });
    renderCart(); bumpCart(); toast('Full look added — bundle discount applied in the cart');
  });
  tabs.addEventListener('click', e => { const t = e.target.closest('.look-tab'); if (t) setLook(+t.dataset.i, true); });
  $('[data-look-prev]').addEventListener('click', () => setLook(active - 1, true));
  $('[data-look-next]').addEventListener('click', () => setLook(active + 1, true));
  // swipe on floor
  let sx = null;
  floor.addEventListener('pointerdown', e => sx = e.clientX);
  floor.addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 50) setLook(active + (e.clientX < sx ? 1 : -1), true); sx = null; });

  // auto-walk
  const AUTO_MS = 6000;
  function restartBar() {
    $$('.look-tab .bar i').forEach(i => { i.style.transition = 'none'; i.style.width = '0'; });
    const bar = $(`.look-tab[data-i="${active}"] .bar i`);
    if (bar && timer !== 'stopped') { void bar.offsetWidth; bar.style.transition = `width ${AUTO_MS}ms linear`; bar.style.width = '100%'; }
  }
  function startAuto() {
    if (timer === 'stopped' || looks.length < 2) return;
    clearInterval(timer); timer = setInterval(() => setLook(active + 1), AUTO_MS); restartBar();
  }
  function stopAuto() { clearInterval(timer); timer = 'stopped'; $$('.look-tab .bar i').forEach(i => { i.style.transition = 'none'; i.style.width = '0'; }); }
  const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) startAuto(); else if (timer !== 'stopped') clearInterval(timer); }, { threshold: 0.4 });
  io.observe($('#runway'));
  window.addEventListener('resize', layoutRunway);
  setLook(0);

  /* =========================================================
     SHOP STORIES
     ========================================================= */
  const storiesEl = $('[data-stories]');
  const stories = D.stories.filter(s => s.image);
  storiesEl.innerHTML = stories.map((s, i) => `
    <button class="story" data-i="${i}">
      <span class="story-ring"><img src="${esc(s.image)}" alt="" loading="lazy"></span>
      <span class="story-title">${esc(s.title)}</span>
    </button>`).join('');
  if (!stories.length) $('#stories').hidden = true;
  const sv = $('[data-story-viewer]');
  let si = 0, sTimer;
  function showStory(i) {
    si = i;
    if (si < 0 || si >= stories.length) return closeStory();
    const s = stories[si];
    $('[data-story-img]', sv).src = s.image;
    $('[data-story-bars]', sv).innerHTML = stories.map((_, k) => `<span><i style="width:${k < si ? 100 : 0}%"></i></span>`).join('');
    const cur = $(`[data-story-bars] span:nth-child(${si + 1}) i`, sv);
    requestAnimationFrame(() => { cur.style.transition = 'width 5s linear'; cur.style.width = '100%'; });
    const p = Store.product(s.productId);
    $('[data-story-product]', sv).innerHTML = p ? `<img src="${esc(p.front)}" alt=""><div><small>${esc(s.title)}</small><strong>${esc(p.name)}</strong><span>${money(p.price)}</span></div><button class="btn-dark" data-story-shop="${p.id}">Shop</button>` : '';
    clearTimeout(sTimer); sTimer = setTimeout(() => showStory(si + 1), 5000);
  }
  function closeStory() { clearTimeout(sTimer); sv.hidden = true; document.body.classList.remove('lock'); }
  storiesEl.addEventListener('click', e => { const b = e.target.closest('.story'); if (!b) return; sv.hidden = false; document.body.classList.add('lock'); showStory(+b.dataset.i); });
  $('[data-story-close]').addEventListener('click', closeStory);
  $('[data-story-prev]').addEventListener('click', () => showStory(Math.max(0, si - 1)));
  $('[data-story-next]').addEventListener('click', () => showStory(si + 1));
  sv.addEventListener('click', e => { const b = e.target.closest('[data-story-shop]'); if (b) { closeStory(); openProduct(b.dataset.storyShop); } });

  /* =========================================================
     SHOP GRID
     ========================================================= */
  const grid = $('[data-grid]');
  const filters = $('[data-filters]');
  const gridProducts = D.products.filter(p => p.inGrid !== false); // colourway duplicates from the rail are hidden here
  const cats = ['All', ...new Set(gridProducts.map(p => p.category).filter(Boolean))];
  let cat = 'All';
  filters.innerHTML = cats.map(c => `<button class="chip ${c === 'All' ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
  function renderGrid() {
    const list = gridProducts.filter(p => cat === 'All' || p.category === cat);
    grid.innerHTML = list.map(p => `
      <article class="card" data-id="${p.id}">
        <div class="card-img">
          <img src="${esc(p.front)}" alt="${esc(p.name)}" loading="lazy">
          ${p.back ? `<img class="alt" src="${esc(p.back)}" alt="" loading="lazy">` : ''}
          <button class="quick">Quick view</button>
        </div>
        <div class="card-meta"><strong>${esc(p.name)}</strong><span>${money(p.price)}</span></div>
        <div class="card-dots">${p.colors.map(c => `<i style="--c:${esc(c.hex)}"></i>`).join('')}</div>
      </article>`).join('');
  }
  filters.addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; cat = b.dataset.cat; $$('.chip', filters).forEach(x => x.classList.toggle('active', x === b)); renderGrid(); });
  grid.addEventListener('click', e => { const c = e.target.closest('.card'); if (c) openProduct(c.dataset.id); });
  renderGrid();

  /* =========================================================
     CART
     ========================================================= */
  const drawer = $('[data-drawer]');
  function bumpCart() { $$('[data-cart-count]').forEach(el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }); }
  function renderCart() {
    $$('[data-cart-count]').forEach(el => el.textContent = Cart.count());
    const box = $('[data-cart-items]');
    if (!Cart.items.length) box.innerHTML = `<div class="empty">Your bag is empty.<br><a href="#rail" data-close-cart>Pick something off the rail &rarr;</a></div>`;
    else box.innerHTML = Cart.items.map((i, idx) => {
      const p = Store.product(i.productId); if (!p) return '';
      return `<div class="ci" data-idx="${idx}">
        <img src="${esc(p.front)}" alt="">
        <div class="ci-text"><strong>${esc(p.name)}</strong><small>${esc([i.color, i.size].filter(Boolean).join(' · '))}${i.lookId ? ' · Look bundle' : ''}</small>
          <div class="qty"><button data-q="-1">−</button><span>${i.qty}</span><button data-q="1">+</button></div></div>
        <div class="ci-right"><span>${money(p.price * i.qty)}</span><button class="link" data-rm>Remove</button></div>
      </div>`;
    }).join('');
    const t = Cart.totals();
    $('[data-bundle-line]').hidden = !t.discount;
    $('[data-cart-discount]').textContent = '−' + money(t.discount);
    $('[data-cart-total]').textContent = money(t.total);
  }
  $('[data-cart-items]').addEventListener('click', e => {
    const row = e.target.closest('.ci'); if (!row) return;
    const idx = +row.dataset.idx, q = e.target.closest('[data-q]');
    if (q) Cart.setQty(idx, Cart.items[idx].qty + +q.dataset.q);
    if (e.target.closest('[data-rm]')) Cart.remove(idx);
    renderCart();
  });
  function openCart(e) { e && e.preventDefault(); if (!modal.hidden) closeModal(); renderCart(); drawer.hidden = false; document.body.classList.add('lock'); requestAnimationFrame(() => drawer.classList.add('open')); }
  function closeCart() { drawer.classList.remove('open'); document.body.classList.remove('lock'); setTimeout(() => drawer.hidden = true, 300); }
  $$('[data-open-cart]').forEach(b => b.addEventListener('click', openCart));
  drawer.addEventListener('click', e => { if (e.target.closest('[data-close-cart]')) closeCart(); });
  $('[data-checkout]').addEventListener('click', () => {
    if (!Cart.items.length) return toast('Your bag is empty');
    const t = Cart.totals();
    const lines = Cart.items.map(i => { const p = Store.product(i.productId); return `• ${p.name} (${[i.color, i.size].filter(Boolean).join(', ')}) × ${i.qty} — ${money(p.price * i.qty)}`; });
    const msg = `Hi ${S.brand}! I'd like to order:\n${lines.join('\n')}${t.discount ? `\nBundle discount: −${money(t.discount)}` : ''}\nTotal: ${money(t.total)}`;
    const num = String(S.whatsapp || '').replace(/\D/g, '');
    if (num) window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, '_blank');
    else toast('Checkout isn’t set up yet — add a WhatsApp number in Store admin');
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!modal.hidden) closeModal(); if (!drawer.hidden) closeCart(); if (!sv.hidden) closeStory(); } });
  renderCart();

  /* reveal on scroll */
  const rv = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); rv.unobserve(en.target); } }), { threshold: 0.15 });
  $$('.rail-section, .runway-section, .stories-section, .shop-section').forEach(el => rv.observe(el));
})();
