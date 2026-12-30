# Improv Inspiration Engine

A web version of Sokkyo, the improv suggestion app. The original Unity project is at [funxfun/Sokkyo](https://github.com/funxfun/Sokkyo).

Built with Freebuff and the Blood programming language.

Tap a category to get a suggestion. Hold to lock it. You can also use a timer.

The app has 20 categories. The Superheroes category gives a superhero name and 3 words about the power.

The Improv games section has search and game descriptions. It has 8 sample categories with video, steps and a sample script. It also has 474 games from [Improv Encyclopedia](https://improvencyclopedia.org/), grouped by the encyclopedia categories. The sample games include Pillars and Story Spine. The encyclopedia data comes from `scripts/scrape-improv-encyclopedia.py` and is saved in `src/data/encyclopediaGames.json`.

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
