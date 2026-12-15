# Things · website handoff

> **On jordanm.co.uk** this folder is the handoff package as supplied, so a newer one can be dropped in over it. Only the models, posters and `manifest.json` are published. The page people see is `/things/index.html`, which shows the posters and draws each model in place with its own script (`/things/_src/things.js`, built to `/things/things.js`). That script follows the lighting and framing in `source/player.js`, so changes there need carrying across. Names and descriptions live in `/_data/things.yml`, and each `id` there has to match one in `manifest.json`. `index.html`, `source/` and the Markdown files are kept out of the published site by `exclude` in `/_config.yml`.

This folder contains all 15 objects. The viewer runs without a build or external scripts. The models include their own textures. Each is a visual reconstruction with some estimated details.

## Preview and deployment

From this folder, run `python3 -m http.server 8000 --bind 127.0.0.1` and open [the gallery](http://127.0.0.1:8000/index.html#timeless). Opening index.html directly from disk shows only the still images. Use HTTP or HTTPS for rotation.

To serve it unchanged, place index.html, the 15 GLBs, posters/ and manifest.json together in a public static folder such as /things/. Serve GLBs as model/gltf-binary. Leave source/ and the Markdown files outside the public directory. The index includes the Three.js bundle, styles and small navigation thumbnails. It fetches a GLB when selected, caches it in memory and renders on demand. There is no CDN dependency.

The hash selects any ID from manifest.json. For example, `/things/index.html#anbernic` opens the handheld. The full gallery follows the system colour scheme. A single object uses a transparent background and hides the controls when the URL contains `?embed`. Put the query before the hash.

```html
<iframe src="/things/index.html?embed#timeless"
  title="The Timeless Way of Building — drag to rotate"
  loading="lazy"
  style="display:block;width:100%;aspect-ratio:4/5;border:0;background:transparent">
</iframe>
```

Drag to orbit, pinch or scroll to zoom, double-click to reset. Focus the canvas for arrow-key rotation, + and − zoom, Home or 0 to reset and Space to start or stop turning. The full gallery also has visible controls. When WebGL cannot start or an asset fails, the viewer switches to WebP posters. Use `?static#owala` to preview that mode.

## Custom integration

- manifest.json lists each id, title, detail, model URL, poster URL, byte size and camera values. Asset paths are relative to this directory. All 860 × 900 posters have alpha. Use them for static grids and lazy loading.
- source/player.js contains the rendering and input code. Camera target and framing spans use metres, angles use degrees. The code applies separate lighting for the headphones, exposure per object, emissive screens and a little contact shading at the PO-33 knobs. A generic GLB viewer can look different.
- source/template.html and gallery.html supply the markup and styles. The viewer works in an isolated iframe, including on a site using its own JS framework. Sites with strict content security policies can move the embedded script and styles to local files or supply matching hashes. Keep support for data images and GLB texture blobs.
- To change the viewer, edit source/, then run `npm install` and `npm run build` there with Node 22. This regenerates ../index.html and ../manifest.json. Keep source/ beside the original models and posters when rebuilding. The separate full collection contains model-generation code and iPad USDZ files.
- Product names, marks and third-party artwork remain with their owners. This package grants no additional licence. See REFERENCES.md for visual sources.
