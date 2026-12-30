import { WORDS } from './data/words.js';
import { PEOPLE } from './data/people.js';
import { SUPERHEROES } from './data/superheroes.js';

// Category order and defaults come from Assets/MainScene.unity (ButtonListPopulate.Categories).
export const CATEGORIES = [
  { id: 'Location', icon: 'location', kind: 'simple', source: 'Location' },
  { id: 'Workplace', icon: 'workplace', kind: 'simple', source: 'Workplace' },
  { id: 'Relation', icon: 'relation', kind: 'simple', source: 'Relation' },
  { id: 'Emotion', icon: 'emotion', kind: 'simple', source: 'Emotion' },
  { id: 'Genre', icon: 'genre', kind: 'simple', source: 'Genre' },
  { id: 'Phrase', icon: 'phrase', kind: 'simple', source: 'Phrase' },
  { id: 'Crime', icon: 'crime', kind: 'simple', source: 'Crime' },
  { id: 'Room', icon: 'room', kind: 'simple', source: 'Room' },
  { id: 'Scene', icon: 'scene', kind: 'scene' },
  { id: 'Character', icon: 'character', kind: 'simple', source: 'Character' },
  { id: 'Speech', icon: 'speech', kind: 'speech' },
  { id: 'Habit', icon: 'habit', kind: 'simple', source: 'Habit' },
  { id: 'Joke', icon: 'joke', kind: 'joke' },
  { id: 'Food', icon: 'food', kind: 'simple', source: 'Food' },
  { id: 'Verb', icon: 'verb', kind: 'simple', source: 'Verb' },
  { id: 'Adjective', icon: 'adjective', kind: 'simple', source: 'Adjective' },
  { id: 'Name', icon: 'name', kind: 'name' },
  { id: 'Famous', icon: 'famous', kind: 'people' },
  { id: 'Mime', icon: 'mime', kind: 'simple', source: 'Mime' },
  { id: 'Superheroes', icon: 'superheroes', kind: 'superhero' },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export const DEFAULT_SELECTED = [
  'Location',
  'Workplace',
  'Relation',
  'Emotion',
  'Phrase',
  'Character',
  'Speech',
  'Joke',
];

export const MAX_CATEGORIES = 10;
export const MIN_CATEGORIES = 1;
export const DEFAULT_INTERVAL = 20;
export const MIN_INTERVAL = 1;
export const MAX_INTERVAL = 130;

function makePool(list) {
  return { unused: [...list], used: [] };
}

function initialPoolFor(category) {
  switch (category.kind) {
    case 'scene':
      return {
        adj: makePool(WORDS.Adjective),
        cha: makePool(WORDS.Character),
        qui: makePool(WORDS.Quirk),
      };
    case 'speech':
      return {
        cha: makePool(WORDS.Character),
        top: makePool(WORDS.Topic),
      };
    case 'joke':
      return {
        main: makePool(WORDS.Joke),
        fod: makePool(WORDS.Noun), // JokeButton.fodder points at Noun.csv in the original prefab.
        cha: makePool(WORDS.Character),
      };
    case 'name':
      return {
        adj: makePool(WORDS.Adjective),
        name: makePool(WORDS.Name),
      };
    case 'superhero':
      return { main: makePool(SUPERHEROES) };
    case 'people':
      // Two pools with the same size. The picker alternates between them, so the
      // famous and infamous counts stay at 50/50.
      return {
        famous: makePool(PEOPLE.filter((person) => person.type === 'famous')),
        infamous: makePool(PEOPLE.filter((person) => person.type === 'infamous')),
        next: Math.random() < 0.5 ? 'famous' : 'infamous',
      };
    default:
      return { main: makePool(WORDS[category.source]) };
  }
}

export function makePools() {
  return Object.fromEntries(CATEGORIES.map((c) => [c.id, initialPoolFor(c)]));
}

function take(pool) {
  if (pool.unused.length === 0) {
    pool.unused = [...pool.used];
    pool.used = [];
  }
  const index = Math.floor(Math.random() * pool.unused.length);
  const value = pool.unused.splice(index, 1)[0];
  pool.used.push(value);
  return value;
}

// JokeButton refills the main list as soon as only three prompts remain.
function takeJokePrompt(pool) {
  const value = take(pool);
  if (pool.unused.length <= 3) {
    pool.unused.push(...pool.used);
    pool.used = [];
  }
  return value;
}

function upperFirst(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function lowerFirst(text) {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

// Keep the original spelling and punctuation, including names and later sentences.
function simpleWord(raw) {
  return upperFirst(raw.trim());
}

// Pick "a" or "an" from the first word's sound. Handles acronyms and "you" sounds.
function indefiniteArticle(phrase) {
  const firstWord = phrase.trim().split(/\s+/)[0] || '';

  if (/^[A-Z]{2,}$/.test(firstWord)) {
    return /^[AEFHILMNORSX]/.test(firstWord) ? 'an' : 'a';
  }

  if (
    /^(?:uni(?:corn|form|que|t|ted|vers|son|cycle|on)|use|user|usual|useful|useless|util|eu|one\b|once\b)/i.test(
      firstWord,
    )
  ) {
    return 'a';
  }

  return /^[aeiou]/i.test(firstWord) ? 'an' : 'a';
}

export function generateWord(categoryId, pools) {
  const category = CATEGORY_BY_ID[categoryId];
  if (!category) return '';

  const pool = pools[categoryId];

  switch (category.kind) {
    case 'scene': {
      const adj = take(pool.adj);
      const cha = take(pool.cha);
      const qui = take(pool.qui);
      return upperFirst(`${adj} ${cha} who ${lowerFirst(qui.trim())}.`);
    }
    case 'speech': {
      const cha = take(pool.cha);
      const top = take(pool.top);
      return upperFirst(`${cha} ${lowerFirst(top.trim())}`);
    }
    case 'name': {
      const adj1 = take(pool.adj);
      const adj2 = take(pool.adj);
      const name = take(pool.name);
      return upperFirst(`${adj1}, ${adj2} ${name}`);
    }
    case 'superhero':
      return take(pool.main);
    case 'people': {
      const type = pool.next;
      pool.next = type === 'famous' ? 'infamous' : 'famous';
      let list = pool[type];
      const other = pool[type === 'famous' ? 'infamous' : 'famous'];
      // If one type runs out first, use the other type so a word still appears.
      if (list.unused.length === 0 && list.used.length === 0) list = other;
      return take(list);
    }
    case 'joke': {
      const prompt = takeJokePrompt(pool.main);
      switch (prompt) {
        case 'Worlds worst': {
          return `World's worst ${take(pool.cha)}`;
        }
        case 'Famous last words of a': {
          const cha = take(pool.cha);
          return `Famous last words of ${indefiniteArticle(cha)} ${cha}`;
        }
        case 'The worst advice from a': {
          const cha = take(pool.cha);
          return `The worst advice from ${indefiniteArticle(cha)} ${cha}`;
        }
        case 'Sex with me is like':
          return `Sex with me is like ${take(pool.fod).toLowerCase()}`;
        case 'Things you can say about':
          return `Things you can say about ${take(pool.fod).toLowerCase()} but not your partner`;
        case 'Rejected product taglines for':
          return `Rejected product taglines for ${take(pool.fod).toLowerCase()}`;
        case 'Rejected product names for':
          return `Rejected product names for ${take(pool.fod).toLowerCase()}`;
        case "The worst advice you've ever heard regarding":
          return `The worst advice you've ever heard regarding ${take(pool.fod).toLowerCase()}`;
        case 'Unlikely confessions regarding':
          return `Unlikely confessions regarding ${take(pool.fod).toLowerCase()}`;
        case 'Unlikely confessions of': {
          const cha = take(pool.cha);
          return `Unlikely confessions of ${indefiniteArticle(cha)} ${cha}`;
        }
        case 'Unlikely infomercial for':
          return `Unlikely infomercial for ${take(pool.fod).toLowerCase()}`;
        default:
          return prompt;
      }
    }
    default:
      return simpleWord(take(pool.main));
  }
}

export function loadSelectedCategories() {
  try {
    const raw = window.localStorage.getItem('sokkyo.selectedCategories.v1');
    if (!raw) return [...DEFAULT_SELECTED];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_SELECTED];
    const valid = CATEGORIES.map((c) => c.id).filter((id) => parsed.includes(id));
    if (valid.length < MIN_CATEGORIES) return [...DEFAULT_SELECTED];
    return valid.slice(0, MAX_CATEGORIES);
  } catch {
    return [...DEFAULT_SELECTED];
  }
}

export function saveSelectedCategories(selected) {
  try {
    window.localStorage.setItem('sokkyo.selectedCategories.v1', JSON.stringify(selected));
  } catch {
    // Private browsing can block storage. The app still works for this session.
  }
}
