# Chengwei Chu — Personal Homepage

Website: **https://chengwei-chu.github.io/**

Static site, no build step. Publish the contents of this folder as the site root.

`index.html` stays on GitHub Pages; the heavy assets are served from jsDelivr
(`cdn.jsdelivr.net/gh/chengwei-chu/chengwei-chu.github.io@main/...`), because
GitHub Pages transfer is very slow from mainland China (measured: a 168 KB
gzipped file stalled for >120 s, while jsDelivr served it in ~2 s).

```
index.html          shell + inline critical CSS (red CHENGWEI loader paints first)
app.css             full stylesheet (fonts inlined)            -> jsDelivr
contour.css         classic-only contour texture, on demand    -> jsDelivr
app.js              classic page bundle (defer, runs on every page for i18n) -> jsDelivr
planet-app.js       three.js planet scene (module, lazy)       -> jsDelivr
three.module.js     vendored three.js                          -> jsDelivr
assets/hero/        classic hero renders (hover unmask)        -> jsDelivr
assets/fragments/   marquee plates                             -> jsDelivr
assets/projects/    project plates (lazy)                      -> jsDelivr
assets/about/       hands texture (lazy)                       -> jsDelivr
```

After changing any file, bump the `?v=` query in `index.html` (app.css / app.js /
planet-app.js / contour.css). jsDelivr resolves `@main` to the latest commit; if a
change is not visible after a few minutes, replace `@main` with the new commit hash.
