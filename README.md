# Showroom Store

A fashion storefront built like a showroom, not a product grid:

1. **Hang rail**: garments hang on a rail. Click one to open it, turn it (Front/Back, or drag), pick a colour and size, and add it to the cart.
2. **The runway**: models walk across the stage (auto-advancing, swipeable). Hotspots on the active model list every piece they wear.
3. **Complete the look**: add one piece, or the whole outfit with an automatic bundle discount.
4. **Shop stories**: story circles that open full-screen, each linked to a product.
5. **Shop grid**, a **cart drawer**, and **WhatsApp checkout**.

It's a plain static site (HTML/CSS/JS) with no build step, so you can host it anywhere: Vercel, Netlify, GitHub Pages or cPanel.

## Add your own clothing

Open **`admin.html`** (there's also a "Store admin" link in the footer).

- **Products → + Add product**: upload a front photo, plus optional back and side photos (a side photo is required for the hang rail — the admin page has photo tips), then set the name, price, sizes and colours.
  Leave **"Remove background"** ticked for photos on a plain white or light backdrop. The garment is cut out automatically so it hangs cleanly on the rail.
  Use the **Rail** switch to choose what hangs on the homepage, and drag rows to reorder them.
- **Runway looks → + Add look**: upload a full-length model photo, add the pieces they're wearing, then click **📍 Place** and click the photo where that piece is.
- **Stories**: vertical (9:16) photos, each linked to a product.
- **Settings**: brand name, currency, WhatsApp order number, bundle discount % and headings.

### Publishing your changes
Admin edits are saved in *your* browser right away. To make them live for every visitor:
1. Click **Export store.json** in the admin.
2. Replace `data/store.json` on your hosted site with the downloaded file, then redeploy.

Uploaded photos are compressed and stored inside `store.json`. If you have a very large catalogue (100+ products), put image files in `images/products/` instead and reference them by path in `store.json`.

> The admin page only changes the browser it's opened in, so visitors can't alter your live store. If you want several staff to manage products from different devices, the next step is a small backend (for example Supabase or Firebase). Ask if you want that.

## Run locally
```bash
python -m http.server 5178
```
Then open http://localhost:5178. You can also open `index.html` directly from disk.

## Demo content
The demo photos come from Unsplash (free to use under the Unsplash License). Garments and models were cut out with `rembg`.
`node tools/build-defaults.js` regenerates the demo `data/store.json`.
