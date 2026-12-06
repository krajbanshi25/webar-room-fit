# Room Fit

See a piece of furniture at its real size in your own room before you buy it. Pick an armchair, sofa, table or plant, change the upholstery, and tap **View in your room**: Android phones place it on your floor with WebXR, iPhones open it in AR Quick Look, and desktops get a 3D view with dimensions and a QR code for your phone.

No markers or printouts. The phone finds the floor on its own.

**Live:** [webar-room-fit-kr.netlify.app](https://webar-room-fit-kr.netlify.app). On a desktop you get the 3D view and a QR code for your phone.

<img src="docs/demo.gif" width="260" alt="Room Fit on an iPhone: a floor plant placed at real size on a wooden floor with AR Quick Look" />

_Recorded on an iPhone 17: the plant opens in AR Quick Look and sits on the floor at its real size._

## What it does

- **True scale.** The models are measured in metres and nothing is rescaled, so a 181 cm sofa covers 181 cm of floor. Pinch-to-resize is switched off in Quick Look for the same reason.
- **Android: WebXR with hit testing.** A ring follows the floor ARCore has found. Tap to put the piece down, tap again somewhere else to move it, and twist with two fingers (or use the arrow buttons) to turn it. A soft contact shadow sits it on the floor.
- **iPhone: AR Quick Look.** Safari has no WebXR, so the page exports the model to USDZ in the browser, with whatever upholstery you picked, and hands it to Apple's viewer. There's no pre-exported file per colour.
- **Desktop: a proper 3D view.** Orbit and zoom, studio lighting, a floor shadow, and dimension lines in centimetres (width, depth, height) that you can turn off.
- **Upholstery options.** The armchair comes in four fabrics and the sofa in four leathers. The recolouring keeps the original weave, seams and creases; only the colour changes. The wood stays wood.
- **Shareable state.** The piece and colour are in the URL (`?piece=sofa_02&fabric=1`), so a link, or the desktop QR code, opens exactly what you were looking at.

## The catalogue

| # | Name | Size (W × D × H) | Options |
| --- | --- | --- | --- |
| 01 | Ida armchair | 85 × 77 × 107 cm | Chalk, sage, terracotta, ink |
| 02 | Buttoned sofa | 181 × 82 × 71 cm | Black, cognac, oxblood, bottle green leather |
| 03 | Lounge chair | 101 × 119 × 117 cm | |
| 04 | Coffee table | 120 × 60 × 39 cm | |
| 05 | Tall side table | 38 × 38 × 76 cm | |
| 06 | Floor plant | 70 × 66 × 84 cm | |

The models are Poly Haven's (CC0); the names are mine. See [CREDITS.md](CREDITS.md).

## Tech

| | |
| --- | --- |
| Rendering | three.js r187, PBR materials, soft (VSM) shadows, ACES tone mapping |
| AR, Android | WebXR Device API: `immersive-ar`, `hit-test`, `dom-overlay` |
| AR, iOS | three.js USDZExporter + AR Quick Look (`<a rel="ar">`) |
| Build | Vite 8, TypeScript 6 (strict), ESLint, Vitest |
| Asset pipeline | glTF Transform, meshoptimizer, sharp |
| Hosting | Static. Netlify config included |

```
src/
  ar/         webxr.ts (session, hit test, placement, twist), quicklook.ts (USDZ export)
  scene/      viewer.ts (renderer, lights, shadow, orbit), models.ts, fabric.ts, dimensions.ts
  lib/        catalog.ts, recolor.ts (unit tested), ar-note.ts (the no-AR message, unit tested)
  ui/         dom.ts, qr.ts, badge.ts (keeps controls clear of Netlify's badge)
  catalog.json  the pieces, their fabric rules and colour options
scripts/      fetch the Poly Haven originals, build GLBs, fabric masks and lighting
```

### How the recolouring works

Each model has one texture atlas holding fabric and wood together. At build time, `scripts/build-assets.ts` makes a mask of the fabric texels from a colour rule in `catalog.json`: for the armchair, "pale and unsaturated"; for the sofa, "not orange-red" (the leather is nearly black, so separating it from dark wood by hue works better than by brightness). In the browser, the chosen colour replaces the masked texels, scaled by each texel's brightness relative to the fabric's average, so creases and stitching keep their light and shade.

It's done on the CPU into an ordinary texture (a few milliseconds for 1024²) rather than in a shader, so the USDZ export picks up the new colour without any special handling.

## How to check it

There's nothing to print. You need a floor.

1. **Desktop.** Open the site. Drag to orbit, scroll to zoom, switch pieces and colours, and toggle *Dimensions*. Click *View in your room* to get the QR code.
2. **Android** (Chrome on an [ARCore-supported phone](https://developers.google.com/ar/devices)). Open the link, pick a piece, tap *View in your room* and allow the camera. Point the phone at the floor and move it slowly until the white ring appears, then tap. Walk around it. A tape measure is a good check: the sofa should be 181 cm end to end.
3. **iPhone or iPad** (Safari, iOS 15+). Tap *View in your room*. Quick Look opens; move the phone over the floor until the piece lands. Try changing the colour first to see it carry over.

Floors that are hard to detect: plain glossy tiles, dark rugs in low light, and very bright sunlight on the floor. A patterned rug or wooden floor in ordinary light works best.

## Run it locally

Requires Node 22.12 or newer.

```bash
npm install
npm run dev
```

The dev server uses HTTPS with a self-signed certificate. WebXR and the camera only work on secure pages. On an Android phone on the same Wi-Fi, open the **Network** URL Vite prints and accept the certificate warning. Quick Look also works from the dev server on an iPhone.

```bash
npm run build      # typecheck + production build
npm run preview    # serve dist/
npm test           # unit tests (recolouring, labels, no-AR message)
npm run lint
```

### Rebuilding the assets

`public/` is committed, so this is only needed if you add or change a piece:

```bash
npm run assets:fetch   # Poly Haven originals into .sources/ (not committed)
npm run assets:build   # GLBs, fabric masks, lighting; prints each model's measured size
```

To add a piece: add its Poly Haven ID to `src/catalog.json` (and a `fabric` block if it should be recolourable), then run both scripts. Use `turn` if the model's front doesn't face the camera.

## Deploy to Netlify from GitHub

1. Push this folder to its own GitHub repository.
2. In Netlify: **Add new site → Import an existing project → GitHub**, and choose the repository.
3. `netlify.toml` fills in the build settings (`npm run build`, publish `dist`, Node 22). Click **Deploy**.
4. Pushes to `main` redeploy; pull requests get preview links.

Netlify serves HTTPS, which WebXR requires. `netlify.toml` sets a `Permissions-Policy` allowing the camera and `xr-spatial-tracking` for this site only, and caches the hashed JS for a year and the models for a week.

On the free plan Netlify adds a small "Powered by Netlify" badge to the bottom-right corner of every page. The page can't move or restyle it, so `src/ui/badge.ts` watches for it and moves up the controls that would sit underneath. On a paid plan you can turn the badge off under **Project configuration → General**, and the layout goes back to normal by itself.

GitHub Actions runs typecheck, lint, tests and a build on every push.

## Performance notes

- The page is about 180 KB of gzipped JS plus the first model (220 KB to 1.4 MB). The USDZ exporter only loads on iPhones, when you tap the button.
- Models keep their full geometry but use 1024 px WebP textures. The plant was the one heavy mesh (45k vertices); it's simplified to half at build time, with no visible difference at room scale.
- After the first piece is shown, the rest of the catalogue is fetched in the background, unless the browser has Data Saver on.

## Known limitations

- **Tested on:** an iPhone 17 (AR Quick Look from Safari) and an Android phone (WebXR in Chrome). Also the 3D viewer, recolouring, dimension labels and QR code in desktop and phone-sized Chrome, the viewer and shadows in Safari in the iOS Simulator, and a check that the USDZ export produces valid files for every piece.
- WebXR AR is built for Chrome on Android. On a phone with neither WebXR nor Quick Look, *View in your room* is hidden and a note says why: Chrome on Android is told the phone needs Google Play Services for AR, other Android browsers are pointed to Chrome, and iPhone browsers other than Safari are pointed to Safari.
- Lighting in AR is the page's studio lighting, not estimated from your room, so a piece can look slightly brighter or cooler than the room around it.

## Licence

Code: MIT, see [LICENSE](LICENSE). Models and lighting: CC0 from Poly Haven, see [CREDITS.md](CREDITS.md).
