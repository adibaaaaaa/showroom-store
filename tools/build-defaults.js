// Regenerates data/store.json + js/defaults.js from the demo seed below.
// Usage: node tools/build-defaults.js
// You don't need this for your own products — use admin.html instead.
const fs = require('fs'), path = require('path');
const C = (n, h) => ({ name: n, hex: h });
const P = (id, name, price, category, img, colors, sizes, desc, onRail = true) =>
  ({ id, name, price, category, front: `images/products/${img}.png`, back: '', colors, sizes, desc, onRail });
const TOP = ['S', 'M', 'L', 'XL'], BOT = ['28', '30', '32', '34'];

/* ---- Hang rail: one collection in several colourways, all shot the same way ---- */
const R = (f) => `images/rail/${f}.webp`;
const HOODIE = [['Sand', '#cdb89a', 'sand'], ['Forest', '#24503a', 'forest'], ['Black', '#1b1b1b', 'black'], ['Heather', '#a7a6a2', 'grey'], ['Charcoal', '#3d3f42', 'charcoal']]
  .map(([name, hex, k]) => ({ name, hex, image: R(`hoodie-${k}`), back: R(`hoodie-${k}-back`), side: R(`hoodie-${k}-side`) }));
const VARSITY = [['Forest', '#1f4a35', 'forest'], ['Black', '#191919', 'black'], ['Navy', '#1d2740', 'navy']]
  .map(([name, hex, k]) => ({ name, hex, image: R(`varsity-${k}`), back: R(`hoodie-${k === 'navy' ? 'charcoal' : k}-back`), side: R(`varsity-${k}-side`) }));
const CREW = [['Oat', '#d6c8ae', 'oat'], ['Black', '#1c1c1c', 'black'], ['Forest', '#25503b', 'forest']]
  .map(([name, hex, k]) => ({ name, hex, image: R(`crew-${k}`), side: R(`crew-${k}-side`) }));
// a rail item = a product shown in one of its colourways (first colour is the one on the hanger)
const variant = (id, name, price, category, list, first, desc, inGrid) => {
  const colors = [...list.filter(c => c.name === first), ...list.filter(c => c.name !== first)];
  return { id, name, price, category, front: colors[0].image, back: colors[0].back || '', side: colors[0].side || '', colors, sizes: TOP, desc, onRail: true, inGrid };
};
const HD = 'Heavyweight 420gsm brushed fleece, dropped shoulders, double-layer hood.';
const VD = 'Our heavyweight hoodie with a flocked varsity print and kangaroo pocket.';
const CD = 'Loopback cotton crewneck in a relaxed, boxy fit with ribbed trims.';

const products = [
  variant('hoodie-sand', 'Everyday Hoodie', 3200, 'Hoodies', HOODIE, 'Sand', HD, true),
  variant('hoodie-forest', 'Everyday Hoodie', 3200, 'Hoodies', HOODIE, 'Forest', HD, false),
  variant('crew-black', 'Crewneck Sweatshirt', 2650, 'Sweatshirts', CREW, 'Black', CD, false),
  { id: 'shawl-blazer', name: 'Shawl Blazer', price: 7900, category: 'Tailoring', front: R('navy-blazer'), back: '', colors: [C('Midnight', '#16243b')], sizes: ['S', 'M', 'L'], desc: 'Shawl-lapel single-breasted blazer with a soft shoulder.', onRail: false },
  variant('hoodie-grey', 'Everyday Hoodie', 3200, 'Hoodies', HOODIE, 'Heather', HD, false),
  variant('crew-oat', 'Crewneck Sweatshirt', 2650, 'Sweatshirts', CREW, 'Oat', CD, true),
  variant('varsity-forest', 'Varsity Hoodie', 3600, 'Hoodies', VARSITY, 'Forest', VD, true),
  variant('hoodie-black', 'Everyday Hoodie', 3200, 'Hoodies', HOODIE, 'Black', HD, false),
  { id: 'tailored-blazer', name: 'Tailored Blazer', price: 7400, category: 'Tailoring', front: R('black-blazer'), back: '', colors: [C('Black', '#141414')], sizes: ['S', 'M', 'L'], desc: 'Sharp, structured and fully lined.', onRail: false },
  variant('hoodie-charcoal', 'Everyday Hoodie', 3200, 'Hoodies', HOODIE, 'Charcoal', HD, false),
  variant('varsity-navy', 'Varsity Hoodie', 3600, 'Hoodies', VARSITY, 'Navy', VD, false),
  variant('crew-forest', 'Crewneck Sweatshirt', 2650, 'Sweatshirts', CREW, 'Forest', CD, false),
  variant('varsity-black', 'Varsity Hoodie', 3600, 'Hoodies', VARSITY, 'Black', VD, false),
  /* ---- more of the shop (not on the rail) ---- */
  P('washed-tee', 'Washed Tee', 1450, 'Tees', 'g-blue-tee', [C('Sky', '#a9c3dc')], TOP, 'Garment-washed cotton jersey with a relaxed, boxy fit.', false),
  P('chunky-knit', 'Chunky Knit', 3900, 'Knitwear', 'g-cream-knit', [C('Oat', '#d8c3a0')], TOP, 'Hand-feel rib knit in a cotton–wool blend.', false),
  P('trucker-jacket', 'Trucker Jacket', 4800, 'Outerwear', 'g-denim', [C('Light wash', '#9db4cc')], TOP, 'Classic denim trucker with a sherpa-lined collar.', false),
  P('fisherman-sweater', 'Fisherman Sweater', 3600, 'Knitwear', 'g-navy-knit', [C('Navy', '#1d2638')], TOP, 'Speckled marl knit with a clean crew neck.', false),
  P('puffer-jacket', 'Puffer Jacket', 8900, 'Outerwear', 'g-puffer', [C('Silver', '#cfd0d1')], TOP, 'Boxy quilted puffer with a stand collar.', false),
  P('linen-blazer', 'Linen Blazer', 6800, 'Tailoring', 'g-blue-blazers', [C('Indigo', '#2f4a73')], ['S', 'M', 'L'], 'Unstructured linen blazer with patch pockets.', false),
  // pieces worn on the runway
  P('draped-tee', 'Draped Oversized Tee', 2400, 'Tees', 'm-6-top', [C('Ash', '#7d786f'), C('Black', '#141414')], TOP, 'Slouchy drop-shoulder tee.', false),
  P('flare-jeans', 'Flare Jeans', 3800, 'Denim', 'm-6-jeans', [C('Mid wash', '#5b7290')], BOT, 'High-rise flare in rigid denim.', false),
  P('curved-tee', 'Curved Hem Tee', 1600, 'Tees', 'm-2-top', [C('Navy', '#1c2233'), C('White', '#f4f4f2')], TOP, 'Longline tee with a curved hem.', false),
  P('slim-jeans', 'Slim Indigo Jeans', 3400, 'Denim', 'm-2-jeans', [C('Indigo', '#2b3d5c')], BOT, 'Slim taper, cuffed at the ankle.', false),
  P('ribbed-tank', 'Ribbed Tank', 1200, 'Tees', 'm-8-top', [C('White', '#f4f4f2'), C('Black', '#141414')], ['XS', 'S', 'M', 'L'], 'Graphic ribbed tank.', false),
  P('cargo-jeans', 'Wide Cargo Jeans', 4200, 'Denim', 'm-8-jeans', [C('Bleach', '#a8bfd6')], BOT, 'Baggy wide-leg cargo denim.', false),
  P('graphic-tee', 'Graphic Tee', 1900, 'Tees', 'm-9-top', [C('Black', '#141414')], TOP, 'Heavy cotton tee with chest print.', false),
  P('cargo-shorts', 'Cargo Shorts', 2300, 'Bottoms', 'm-9-shorts', [C('Black', '#141414'), C('Olive', '#4c5236')], BOT, 'Relaxed cargo shorts with flap pockets.', false),
  P('tee-dress', 'Oversized Tee Dress', 2500, 'Tees', 'm-7-top', [C('Taupe', '#7a7264')], ['XS', 'S', 'M', 'L'], 'Washed jersey tee dress.', false),
  P('mint-tee', 'Mint Tee', 1500, 'Tees', 'm-4-top', [C('Mint', '#bfe3df'), C('White', '#f4f4f2')], TOP, 'Soft-touch cotton tee.', false),
  P('sky-joggers', 'Sky Joggers', 2800, 'Bottoms', 'm-4-pants', [C('Sky', '#8fd0e6')], TOP, 'Tapered fleece joggers.', false),
];
const L = (id, name, img, pieces) => ({ id, name, image: `images/runway/${img}.png`, pieces: pieces.map(([productId, x, y]) => ({ productId, x, y })) });
const looks = [
  L('look-1', 'Soft Grey', 'm-6', [['draped-tee', 46, 28], ['flare-jeans', 50, 72]]),
  L('look-2', 'Navy Basics', 'm-2', [['curved-tee', 52, 29], ['slim-jeans', 50, 68]]),
  L('look-3', 'Cargo Denim', 'm-8', [['ribbed-tank', 50, 26], ['cargo-jeans', 50, 66]]),
  L('look-4', 'Street Black', 'm-9', [['graphic-tee', 50, 28], ['cargo-shorts', 50, 54]]),
  L('look-5', 'Earth Tone', 'm-7', [['tee-dress', 50, 36]]),
  L('look-6', 'Mint Days', 'm-4', [['mint-tee', 50, 27], ['sky-joggers', 50, 66]]),
];
const stories = [
  ['New drop', 's1', 'varsity-forest'], ['Tailored', 's2', 'tailored-blazer'], ['Knit season', 's3', 'chunky-knit'],
  ['Layer up', 's4', 'hoodie-grey'], ['Wide leg', 's5', 'cargo-jeans'], ['Street', 's6', 'graphic-tee'],
].map(([title, img, productId], i) => ({ id: 'story-' + (i + 1), title, image: `images/stories/${img}.jpg`, productId }));
const store = {
  settings: {
    brand: 'Maison', currency: 'Tk', currencyAfter: false, whatsapp: '', bundleDiscount: 10,
    heroEyebrow: 'New Collection', heroSub: 'Premium Streetwear',
    runwayLabel: 'The Runway — Collection 04', runwayTitle: 'Fall ’26 Edit',
    footerNote: 'Made in small batches. Shipped with care.'
  }, products, looks, stories
};
const root = path.join(__dirname, '..');
fs.writeFileSync(path.join(root, 'data/store.json'), JSON.stringify(store, null, 2));
fs.writeFileSync(path.join(root, 'js/defaults.js'), '/* Fallback copy of data/store.json for opening index.html straight from disk. */\nwindow.DEFAULT_STORE = ' + JSON.stringify(store) + ';\n');
console.log('products', products.length, 'looks', looks.length);
