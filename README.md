# Chengwei Chu — Personal Homepage

Website: **https://chengwei-chu.github.io/**

Static site, no build step, no third-party CDN. Publish the contents of this folder
as the site root; every file is served from the same origin.

```
index.html          shell + inline critical CSS (red CHENGWEI loader paints first)
app.css             full stylesheet (fonts inlined); loaded async in planet mode
contour.css         classic-only contour texture, loaded on demand
app.js              classic page bundle (defer, runs on every page for i18n)
planet-app.js       three.js planet scene (module)
three.module.js     vendored three.js
assets/hero/        classic hero renders (hover unmask)
assets/fragments/   marquee plates
assets/projects/    project plates (lazy)
assets/about/       hands texture (lazy)
```

Loading strategy:

- The opening mode is decided in `<head>`. Classic mode gets a render-blocking
  `app.css` (no flash); planet mode appends it asynchronously, so the red loader
  renders from the HTML alone even if the stylesheet is slow or unavailable.
- The 3D scene is a module; if it fails to arrive within 15s (or throws), the
  page falls back to a fully initialised classic page.
- Images are lazy: fragments on demand, projects on scroll, hands when About
  approaches the viewport.

After changing any file, bump the `?v=` query in `index.html`
(`app.css` / `app.js` / `planet-app.js` / `contour.css`).
