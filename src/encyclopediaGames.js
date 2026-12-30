// Improv games from improvencyclopedia.org, grouped by the categories on that site.
// The data file comes from scripts/scrape-improv-encyclopedia.py.
import GAMES from './data/encyclopediaGames.json';

const SOURCE = 'Improv Encyclopedia';

function slug(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const ENCYCLOPEDIA_GAMES = GAMES.map((game, index) => ({
  id: `enc-${index}`,
  name: game.name,
  desc: game.desc,
  url: game.url,
  categories: game.categories,
  encyclopedia: true,
}));

const groups = new Map();
for (const game of ENCYCLOPEDIA_GAMES) {
  for (const category of game.categories) {
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(game);
  }
}

export const ENCYCLOPEDIA_CATEGORIES = [...groups.entries()]
  .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
  .map(([name, games]) => ({
    id: `enc-${slug(name)}`,
    name,
    blurb: `${name} games from the ${SOURCE}. Pick a game to read the description.`,
    source: SOURCE,
    games,
  }));
