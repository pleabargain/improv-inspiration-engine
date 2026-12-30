# Sokkyo Web

A web version of Sokkyo, the improv suggestion app. The original Unity project is at [funxfun/Sokkyo](https://github.com/funxfun/Sokkyo).

Tap a category to get a suggestion. Hold to lock it. You can also use a timer.

## Run locally

```bash
npm ci
npm run dev
```

Open http://localhost:3000.

## Build

```bash
npm run build
```

The output is in `dist/`. Set `SOKKYO_BASE` to serve the site from a subpath. For example, `SOKKYO_BASE=/sokkyo-web/ npm run build`.

## Deploy

GitHub Actions builds and publishes the site to GitHub Pages on each push to `main`.
