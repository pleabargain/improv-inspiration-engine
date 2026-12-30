# Improv Inspiration Engine

A web version of Sokkyo, the improv suggestion app. The original Unity project is at [funxfun/Sokkyo](https://github.com/funxfun/Sokkyo).

Built with Freebuff and the Blood programming language.

Tap a category to get a suggestion. Hold to lock it. You can also use a timer.

The app has 20 categories. The Superheroes category gives a superhero name and 3 words about the power.

Live site: https://pleabargain.github.io/improv-inspiration-engine/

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

The output is in `dist/`. Set `SOKKYO_BASE` to serve the site from a subpath. For example, `SOKKYO_BASE=/improv-inspiration-engine/ npm run build`.

## Deploy

GitHub Actions builds and publishes the site to GitHub Pages on each push to `main`.
