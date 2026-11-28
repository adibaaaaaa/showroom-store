/* Data layer — shared by the storefront and the admin.
   Your catalogue lives in data/store.json (the published default).
   Edits made in admin.html are saved in this browser (IndexedDB) and can be
   exported back to data/store.json to publish them for every visitor. */
(function () {
  const DB_NAME = 'showroom-store';
  const KEY = 'store';

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbGet(key) {
    try {
      const db = await openDB();
      return await new Promise((res, rej) => {
        const r = db.transaction('kv').objectStore('kv').get(key);
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    } catch (e) { return undefined; }
  }
  async function idbSet(key, val) {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(val, key);
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
    });
  }
  async function idbDel(key) {
    const db = await openDB();
    return new Promise((res) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').delete(key);
      tx.oncomplete = () => res();
    });
  }

  async function loadDefault() {
    try {
      const r = await fetch('data/store.json', { cache: 'no-cache' });
      if (r.ok) return await r.json();
    } catch (e) { /* file:// or offline */ }
    return JSON.parse(JSON.stringify(window.DEFAULT_STORE || { settings: {}, products: [], looks: [], stories: [] }));
  }

  const Store = {
    data: null,
    isLocal: false,
    async load() {
      const local = await idbGet(KEY);
      if (local && local.products) { this.data = local; this.isLocal = true; }
      else { this.data = await loadDefault(); this.isLocal = false; }
      this.data.settings = Object.assign({
        brand: 'Maison', currency: 'Tk', currencyAfter: false, whatsapp: '',
        bundleDiscount: 10, heroEyebrow: 'New Collection', heroSub: 'Premium Streetwear',
        runwayLabel: 'The Runway — Collection 04', runwayTitle: "Fall '26 Women",
        footerNote: 'Made in small batches. Shipped with care.'
      }, this.data.settings || {});
      this.data.products ||= []; this.data.looks ||= []; this.data.stories ||= [];
      // demo side views: locally saved data from before they existed gets them from the published demo
      // (only for demo products whose front photo is unchanged — your own uploads are never touched)
      if (this.isLocal) {
        const pub = await loadDefault();
        for (const p of this.data.products) {
          const d = (pub.products || []).find(x => x.id === p.id && x.front === p.front);
          if (!d) continue;
          if (!p.side && d.side) p.side = d.side;
          for (const c of p.colors || []) {
            const dc = (d.colors || []).find(x => x.name === c.name && x.image === c.image);
            if (dc && dc.side && !c.side) c.side = dc.side;
          }
        }
      }
      return this.data;
    },
    async save() { await idbSet(KEY, this.data); this.isLocal = true; },
    async reset() { await idbDel(KEY); this.isLocal = false; return this.load(); },
    product(id) { return this.data.products.find(p => p.id === id); },
    money(n) {
      const s = this.data.settings;
      const v = Math.round(n).toLocaleString('en-US');
      const c = String(s.currency || '');
      return s.currencyAfter ? `${v} ${c}` : `${c}${/[A-Za-z.]$/.test(c) ? ' ' : ''}${v}`;
    },
    uid(prefix) { return (prefix || 'id') + '-' + Math.random().toString(36).slice(2, 8); }
  };

  /* ---------- Cart (per visitor, localStorage) ---------- */
  const CART_KEY = 'showroom-cart';
  const Cart = {
    items: [],
    load() { try { this.items = JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch (e) { this.items = []; } },
    save() { try { localStorage.setItem(CART_KEY, JSON.stringify(this.items)); } catch (e) {} },
    add(item) {
      const same = this.items.find(i => i.productId === item.productId && i.color === item.color && i.size === item.size && i.lookId === item.lookId);
      if (same) same.qty += item.qty || 1; else this.items.push(Object.assign({ qty: 1 }, item));
      this.save();
    },
    remove(idx) { this.items.splice(idx, 1); this.save(); },
    setQty(idx, q) { if (q <= 0) return this.remove(idx); this.items[idx].qty = q; this.save(); },
    count() { return this.items.reduce((a, i) => a + i.qty, 0); },
    totals() {
      let sub = 0;
      for (const i of this.items) { const p = Store.product(i.productId); if (p) sub += p.price * i.qty; }
      // Bundle discount: a look whose every piece is in the bag (added as that look)
      let discount = 0;
      const pct = (Number(Store.data.settings.bundleDiscount) || 0) / 100;
      for (const look of Store.data.looks) {
        const ids = look.pieces.map(x => x.productId);
        if (!ids.length) continue;
        const sets = Math.min(...ids.map(id => this.items.filter(i => i.productId === id && i.lookId === look.id).reduce((a, i) => a + i.qty, 0)));
        if (sets > 0) {
          const lookTotal = ids.reduce((a, id) => a + ((Store.product(id) || {}).price || 0), 0);
          discount += lookTotal * pct * sets;
        }
      }
      return { sub, discount, total: sub - discount };
    }
  };

  window.Store = Store;
  window.Cart = Cart;
  // resolved by app.js once the storefront is set up (the 3D rail module waits for it)
  window.shopReady = new Promise(r => { window.__shopReadyResolve = r; });
})();
