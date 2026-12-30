import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  CATEGORIES,
  CATEGORY_BY_ID,
  DEFAULT_INTERVAL,
  MAX_CATEGORIES,
  MAX_INTERVAL,
  MIN_CATEGORIES,
  MIN_INTERVAL,
  generateWord,
  loadSelectedCategories,
  makePools,
  saveSelectedCategories,
} from './game.js';
import { IMPROV_GAME_CATEGORIES } from './improvGames.js';
import { ENCYCLOPEDIA_CATEGORIES, ENCYCLOPEDIA_GAMES } from './encyclopediaGames.js';

const ALL_GAME_CATEGORIES = [...IMPROV_GAME_CATEGORIES, ...ENCYCLOPEDIA_CATEGORIES];

function snippet(text, max = 150) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function getSearchResults(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const seen = new Set();
  const results = [];
  for (const category of ALL_GAME_CATEGORIES) {
    for (const game of category.games) {
      const key = game.name.toLowerCase();
      if (seen.has(key)) continue;
      if (game.name.toLowerCase().includes(q) || String(game.desc || '').toLowerCase().includes(q)) {
        seen.add(key);
        results.push({ categoryId: category.id, categoryName: category.name, game });
      }
    }
  }
  return results;
}

const HOLD_MS = 500;
const STEP_AMOUNTS = [-30, -10, -5, 5, 10, 30];
const BASE = import.meta.env.BASE_URL || '/';

function asset(path) {
  return BASE + String(path).replace(/^\//, '');
}

const audioCache = new Map();
const SOUND_PREF_KEY = 'sokkyo.soundEnabled.v1';

function loadSoundPreference() {
  try {
    return window.localStorage.getItem(SOUND_PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

function saveSoundPreference(value) {
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, value ? 'on' : 'off');
  } catch {
    // Private browsing can block storage. The setting still works for this session.
  }
}

let soundEnabled = loadSoundPreference();

function playSound(file, volume = 0.5) {
  if (!soundEnabled) return;
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
  try {
    let audio = audioCache.get(file);
    if (!audio) {
      audio = new Audio(asset(`/assets/sounds/${file}`));
      audio.preload = 'auto';
      audioCache.set(file, audio);
    }
    audio.volume = volume;
    audio.currentTime = 0;
    const promise = audio.play();
    if (promise && typeof promise.catch === 'function') promise.catch(() => {});
  } catch {
    // Sound is a nice-to-have. Ignore blocked autoplay or missing audio support.
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function iconSrc(name) {
  return asset(`/assets/icons/${name}.png`);
}

function SpeakerIcon({ muted }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 9.5v5h3.4l4.6 3.7V5.8L7.4 9.5H4Z" fill="currentColor" />
      {muted ? (
        <path
          d="M16 9.2l4.8 5.6M20.8 9.2L16 14.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      ) : (
        <>
          <path
            d="M15.2 9.1a4 4 0 0 1 0 5.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M17.8 6.7a7.6 7.6 0 0 1 0 10.6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

function TimerDial({ timeLeft, total }) {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const fraction = clamp(timeLeft / total, 0, 1);
  const shown = Math.max(1, Math.round(timeLeft));

  return (
    <div className="timer-dial" role="timer" aria-label={`${Math.ceil(timeLeft)} seconds left in this round`}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle className="timer-track" cx="20" cy="20" r={radius} />
        <circle
          className="timer-progress"
          cx="20"
          cy="20"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          transform="rotate(-90 20 20)"
        />
      </svg>
      <span className="timer-dial-text" aria-hidden="true">
        {shown}
      </span>
    </div>
  );
}

export default function App() {
  const poolsRef = useRef(null);
  if (poolsRef.current === null) poolsRef.current = makePools();

  const [selected, setSelected] = useState(() => loadSelectedCategories());
  const [currentCategory, setCurrentCategory] = useState(() => selected[0]);
  const [word, setWord] = useState(null);
  const [lockedCategory, setLockedCategory] = useState(null);

  const [timed, setTimed] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [roundSeconds, setRoundSeconds] = useState(DEFAULT_INTERVAL);
  const [menuDraft, setMenuDraft] = useState(DEFAULT_INTERVAL);

  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [gameCategoryId, setGameCategoryId] = useState(null);
  const [openGameName, setOpenGameName] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [timerMenuOpen, setTimerMenuOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(() => soundEnabled);

  const [press, setPress] = useState(null);
  const pressRef = useRef(null);
  const gamesBodyRef = useRef(null);

  const [pickerMessage, setPickerMessage] = useState('');
  const [shakeId, setShakeId] = useState(null);
  const shakeTimerRef = useRef(0);
  const messageTimerRef = useRef(0);

  const wordSeqRef = useRef(0);
  const timeLeftRef = useRef(0);
  const finishTimerRef = useRef(null);

  const fitRef = useRef(null);
  const wordTextRef = useRef(null);

  timeLeftRef.current = timeLeft;

  const showWord = useCallback(
    (categoryId, { sound = true } = {}) => {
      const id = categoryId || currentCategory || selected[0];
      const result = generateWord(id, poolsRef.current);
      const person = result && typeof result === 'object' ? result : null;
      wordSeqRef.current += 1;
      setWord({
        text: person ? person.name : result,
        person,
        categoryId: id,
        seq: wordSeqRef.current,
      });
      if (sound) playSound('Pop.wav', 0.32);
    },
    [currentCategory, selected],
  );

  // Called by the countdown when a timed round reaches zero.
  finishTimerRef.current = () => {
    playSound('Alarm2.mp3', 0.62);
    const id = lockedCategory || currentCategory;
    const result = generateWord(id, poolsRef.current);
    const person = result && typeof result === 'object' ? result : null;
    wordSeqRef.current += 1;
    setWord({
      text: person ? person.name : result,
      person,
      categoryId: id,
      seq: wordSeqRef.current,
    });
    timeLeftRef.current = roundSeconds;
    setTimeLeft(roundSeconds);
  };

  // Countdown. performance.now() keeps time correct after a background tab wakes up.
  useEffect(() => {
    if (!timerRunning) return undefined;

    let last = performance.now();
    const intervalId = window.setInterval(() => {
      const now = performance.now();
      const delta = (now - last) / 1000;
      last = now;
      const next = timeLeftRef.current - delta;

      if (next <= 0) {
        timeLeftRef.current = 0;
        setTimeLeft(0);
        finishTimerRef.current?.();
      } else {
        timeLeftRef.current = next;
        setTimeLeft(next);
      }
    }, 80);

    return () => window.clearInterval(intervalId);
  }, [timerRunning]);

  // Fit the long suggestions to the word box, from the original best-fit text.
  useLayoutEffect(() => {
    const fit = () => {
      const box = fitRef.current;
      const text = wordTextRef.current;
      if (!box || !text) return;

      const maxSize = Math.min(84, Math.max(46, box.clientWidth * 0.16));
      const minSize = 18;
      let size = maxSize;
      text.style.fontSize = `${size}px`;

      while (
        size > minSize &&
        (text.scrollHeight > box.clientHeight + 1 || text.scrollWidth > box.clientWidth + 1)
      ) {
        size -= 1;
        text.style.fontSize = `${size}px`;
      }
    };

    fit();
    const observer = new ResizeObserver(fit);
    if (fitRef.current) observer.observe(fitRef.current);
    return () => observer.disconnect();
  }, [word, lockedCategory, timed]);

  useEffect(
    () => () => {
      window.clearTimeout(shakeTimerRef.current);
      window.clearTimeout(messageTimerRef.current);
    },
    [],
  );

  // Escape closes whichever overlay is open.
  useEffect(() => {
    if (!categoryMenuOpen && !timerMenuOpen && !gamesOpen && !helpOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (helpOpen) {
        setHelpOpen(false);
      } else if (gamesOpen) {
        if (openGameName) setOpenGameName(null);
        else if (gameCategoryId) setGameCategoryId(null);
        else setGamesOpen(false);
      } else if (categoryMenuOpen) {
        setCategoryMenuOpen(false);
        setPickerMessage('');
        if (timed) setTimerRunning(true);
      } else if (timerMenuOpen) {
        setTimerMenuOpen(false);
        if (timed && timeLeftRef.current > 0) setTimerRunning(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [categoryMenuOpen, timerMenuOpen, gamesOpen, gameCategoryId, openGameName, helpOpen, timed]);

  // Start each games screen at the top when the player moves between levels.
  useEffect(() => {
    if (gamesBodyRef.current) gamesBodyRef.current.scrollTop = 0;
  }, [gameCategoryId, openGameName, gamesOpen]);

  function startCountdown(seconds) {
    timeLeftRef.current = seconds;
    setTimeLeft(seconds);
    setTimerRunning(true);
  }

  // ---------- Word actions ----------

  function handleCategoryShort(id) {
    setCurrentCategory(id);
    if (timed) return;
    showWord(id);
  }

  function handleCategoryLong(id) {
    if (timed || lockedCategory) return;
    setLockedCategory(id);
    setCurrentCategory(id);
    showWord(id, { sound: false });
    playSound('Lock.wav', 0.55);
  }

  function handleLockedShort() {
    if (timed || !lockedCategory) return;
    showWord(lockedCategory);
  }

  function handleLockedLong() {
    if (timed || !lockedCategory) return;
    showWord(lockedCategory, { sound: false });
    setLockedCategory(null);
    playSound('Lock.wav', 0.55);
  }

  function handleMidTap() {
    if (timed || categoryMenuOpen || timerMenuOpen) return;

    if (lockedCategory) {
      showWord(lockedCategory);
      return;
    }

    const pool = selected.length > 1 ? selected.filter((id) => id !== currentCategory) : selected;
    const id = pool[Math.floor(Math.random() * pool.length)];
    setCurrentCategory(id);
    showWord(id);
  }

  // ---------- Press-and-hold logic ----------

  function beginPress(id, scope, event, keyboard = false) {
    if (timed) return;
    if (!keyboard && event.button !== 0) return;

    if (!keyboard && event.currentTarget && event.pointerId !== undefined) {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Some browsers do not allow capture for every pointer type.
      }
    }

    const entry = { id, scope, startedAt: performance.now(), keyboard };
    pressRef.current = entry;
    setPress(entry);
  }

  function finishPress(id, scope) {
    const entry = pressRef.current;
    if (!entry || entry.id !== id || entry.scope !== scope) return false;

    pressRef.current = null;
    setPress(null);
    const wasLong = performance.now() - entry.startedAt >= HOLD_MS;

    if (scope === 'category') {
      if (wasLong) handleCategoryLong(id);
      else handleCategoryShort(id);
    } else if (scope === 'locked') {
      if (wasLong) handleLockedLong();
      else handleLockedShort();
    }
    return true;
  }

  function cancelPress(id, scope) {
    const entry = pressRef.current;
    if (!entry || entry.id !== id || entry.scope !== scope) return;
    pressRef.current = null;
    setPress(null);
  }

  function onCategoryPointerDown(id, event) {
    beginPress(id, 'category', event);
  }

  function onCategoryPointerUp(id) {
    if (finishPress(id, 'category')) return;
    if (timed) setCurrentCategory(id);
  }

  function onCategoryKeyDown(id, event) {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (timed) {
      if (!event.repeat) setCurrentCategory(id);
      return;
    }
    if (event.repeat) return;
    beginPress(id, 'category', event, true);
  }

  function onCategoryKeyUp(id, event) {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (timed) return;
    finishPress(id, 'category');
  }

  function onLockedPointerDown(event) {
    if (!lockedCategory) return;
    beginPress(lockedCategory, 'locked', event);
  }

  function onLockedPointerUp() {
    if (!lockedCategory) return;
    finishPress(lockedCategory, 'locked');
  }

  function onLockedKeyDown(event) {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (timed || !lockedCategory || event.repeat) return;
    beginPress(lockedCategory, 'locked', event, true);
  }

  function onLockedKeyUp(event) {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (timed || !lockedCategory) return;
    finishPress(lockedCategory, 'locked');
  }

  function isPressing(id, scope) {
    return Boolean(press && press.id === id && press.scope === scope);
  }

  // ---------- Category picker ----------

  function flashPickerMessage(text) {
    setPickerMessage(text);
    window.clearTimeout(messageTimerRef.current);
    messageTimerRef.current = window.setTimeout(() => {
      setPickerMessage((current) => (current === text ? '' : current));
    }, 2600);
  }

  function flashShake(id) {
    setShakeId(id);
    window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => setShakeId(null), 460);
  }

  function commitSelected(next) {
    const ordered = CATEGORIES.map((category) => category.id).filter((id) => next.includes(id));
    setSelected(ordered);
    saveSelectedCategories(ordered);

    if (!ordered.includes(currentCategory)) setCurrentCategory(ordered[0]);
    if (lockedCategory && !ordered.includes(lockedCategory)) setLockedCategory(null);
  }

  function toggleCategory(id) {
    setPickerMessage('');

    if (selected.includes(id)) {
      if (selected.length <= MIN_CATEGORIES) {
        flashPickerMessage('Keep at least one category on the main screen.');
        flashShake(id);
        return;
      }
      commitSelected(selected.filter((item) => item !== id));
      return;
    }

    if (selected.length >= MAX_CATEGORIES) {
      flashPickerMessage('You can pick up to 10. Remove one first.');
      flashShake(id);
      return;
    }

    commitSelected([...selected, id]);
  }

  function openCategoryMenu() {
    setCategoryMenuOpen(true);
    setHelpOpen(false);
    setPickerMessage('');
    if (timerRunning) setTimerRunning(false);
  }

  function closeCategoryMenu() {
    setCategoryMenuOpen(false);
    setGamesOpen(false);
    setHelpOpen(false);
    setGameCategoryId(null);
    setOpenGameName(null);
    setSearchQuery('');
    setPickerMessage('');
    if (timed) setTimerRunning(true);
  }

  // ---------- Help ----------

  function openHelp() {
    setHelpOpen(true);
  }

  function closeHelp() {
    setHelpOpen(false);
  }

  // ---------- Improv games ----------

  function openGames() {
    setGameCategoryId(null);
    setOpenGameName(null);
    setSearchQuery('');
    setGamesOpen(true);
  }

  function openGame(categoryId, gameName) {
    setGameCategoryId(categoryId);
    setOpenGameName(gameName);
  }

  function handleGamesBack() {
    if (openGameName) setOpenGameName(null);
    else if (gameCategoryId) setGameCategoryId(null);
    else setGamesOpen(false);
  }

  // ---------- Timer ----------

  function openTimerMenu() {
    if (timed) return;
    setTimerMenuOpen(true);
    if (timerRunning) setTimerRunning(false);
  }

  function cancelTimerMenu() {
    setTimerMenuOpen(false);
    if (timed && timeLeftRef.current > 0) setTimerRunning(true);
  }

  function confirmTimerMenu() {
    const seconds = clamp(menuDraft, MIN_INTERVAL, MAX_INTERVAL);
    setMenuDraft(seconds);
    setRoundSeconds(seconds);
    setTimed(true);
    setTimerMenuOpen(false);
    startCountdown(seconds);
    playSound('Pop.wav', 0.25);
  }

  function adjustDraft(amount) {
    setMenuDraft((value) => clamp(value + amount, MIN_INTERVAL, MAX_INTERVAL));
  }

  function handleSwitchMode() {
    if (timed) {
      // Back to touch mode. Like the original, this also gives a fresh suggestion.
      setTimed(false);
      setTimerRunning(false);
      setTimerMenuOpen(false);
      showWord(lockedCategory || currentCategory);
      return;
    }
    openTimerMenu();
  }

  function toggleSound() {
    const next = !soundOn;
    soundEnabled = next;
    setSoundOn(next);
    saveSoundPreference(next);
    // Play a short confirmation when sound is turned back on.
    if (next) playSound('Pop.wav', 0.25);
  }

  // ---------- Render ----------

  const rows = selected.length <= 2 ? 1 : Math.ceil(selected.length / 2);
  const hasLock = Boolean(lockedCategory);
  const lockedCategoryInfo = hasLock ? CATEGORY_BY_ID[lockedCategory] : null;
  const statusText = hasLock
    ? 'Locked in · hold to unlock'
    : timed
      ? `Timed mode · ${roundSeconds}s rounds`
      : 'Hold a category to lock it';

  const selectedGameCategory = gameCategoryId
    ? ALL_GAME_CATEGORIES.find((category) => category.id === gameCategoryId) || null
    : null;
  const selectedGame =
    selectedGameCategory && openGameName
      ? selectedGameCategory.games.find((game) => game.name === openGameName) || null
      : null;
  const trimmedQuery = searchQuery.trim();
  const searchResults = trimmedQuery ? getSearchResults(trimmedQuery) : [];

  const wordHint = timed
    ? 'Next suggestion when the timer ends'
    : hasLock
      ? 'Tap for another · hold the big button to unlock'
      : 'Tap here for another suggestion';

  const midLabel = timed
    ? 'Timed mode. The suggestion changes when the timer ends.'
    : hasLock
      ? 'New suggestion from the locked category.'
      : 'New random suggestion.';

  return (
    <div className="stage">
      <main className="app" aria-label="Sokkyo improv suggestion app">
        <header className="topbar">
          <button
            type="button"
            className="topbar-btn menu-btn"
            aria-label="Categories, improv games, help and sound options"
            title="Categories, improv games, help and sound options"
            onClick={openCategoryMenu}
          >
            <img src={asset('/assets/ui/menu.png')} alt="" draggable="false" />
          </button>

          <div className="topbar-center">
            <span className="topbar-brand">Sokkyo</span>
            <span className="topbar-category">{currentCategory}</span>
            <span className="topbar-status">{statusText}</span>
          </div>

          <button
            type="button"
            className="topbar-btn switch-btn"
            aria-label={timed ? 'Switch back to touch controls' : 'Set a timer'}
            onClick={handleSwitchMode}
          >
            <img
              src={asset(timed ? '/assets/ui/touch.png' : '/assets/ui/timer.png')}
              alt=""
              draggable="false"
            />
          </button>
        </header>

        <section
          className={`word-zone${hasLock ? ' has-lock' : ''}${timed ? ' is-timed' : ''}`}
          aria-label="Suggestion"
        >
          {hasLock && <img className="word-lock" src={asset('/assets/ui/lock.png')} alt="" draggable="false" />}
          {timed && <TimerDial timeLeft={timeLeft} total={roundSeconds} />}

          {word ? (
            <button
              type="button"
              className={`word-hit${word.person ? ' has-person' : ''}`}
              onClick={handleMidTap}
              aria-label={
                word.person
                  ? `${word.person.name}. ${word.person.type}, ${word.person.region}. ${word.person.why} ${midLabel}`
                  : midLabel
              }
            >
              {word.person ? (
                <span
                  key={word.seq}
                  className="person-card"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <span className="person-head">
                    <span className="person-photo-wrap">
                      <img
                        className="person-photo"
                        src={asset(word.person.photo)}
                        alt={`Photo of ${word.person.name}`}
                        draggable="false"
                      />
                    </span>
                    <span className="person-info">
                      <span className={`person-badge is-${word.person.type}`}>
                        {word.person.type}
                      </span>
                      <span className="person-name">{word.person.name}</span>
                      <span className="person-region">{word.person.region}</span>
                    </span>
                  </span>
                  <span className="person-why">{word.person.why}</span>
                </span>
              ) : (
                <span className="word-fit" ref={fitRef}>
                  <span
                    key={word.seq}
                    ref={wordTextRef}
                    className="word-text"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {word.text}
                  </span>
                </span>
              )}
              <span className="word-hint" aria-hidden="true">
                {wordHint}
              </span>
            </button>
          ) : (
            <button
              type="button"
              className="word-hit welcome-hit"
              onClick={handleMidTap}
              aria-label="Welcome to Sokkyo. Press to get a random suggestion, or choose a category button below."
            >
              <span className="welcome">
                <img className="welcome-mark" src={asset('/assets/icon.png')} alt="" draggable="false" />
                <span className="welcome-title">Welcome to Sokkyo!</span>
                <span className="welcome-text">To get started, touch one of the buttons!</span>
              </span>
              <span className="word-hint" aria-hidden="true">
                Tap here for a random suggestion
              </span>
            </button>
          )}
        </section>

        <section className="deck" aria-label="Categories">
          {lockedCategory ? (
            <button
              type="button"
              className={`locked-btn${isPressing(lockedCategory, 'locked') ? ' is-pressing' : ''}`}
              onPointerDown={onLockedPointerDown}
              onPointerUp={onLockedPointerUp}
              onPointerCancel={() => cancelPress(lockedCategory, 'locked')}
              onKeyDown={onLockedKeyDown}
              onKeyUp={onLockedKeyUp}
              onBlur={() => cancelPress(lockedCategory, 'locked')}
              onContextMenu={(event) => event.preventDefault()}
              aria-label={`Locked category: ${lockedCategory}. ${
                timed
                  ? 'The suggestion changes when the timer ends.'
                  : 'Press for a new word. Hold for half a second to unlock.'
              }`}
              title={timed ? undefined : 'Tap for a new word · Hold to unlock'}
            >
              <span className="locked-eyebrow">Locked into:</span>
              <img
                className="locked-icon"
                src={iconSrc(lockedCategoryInfo.icon)}
                alt=""
                draggable="false"
              />
              <span className="locked-name">{lockedCategory}</span>
              <span className="locked-hint" aria-hidden="true">
                {timed ? 'The suggestion changes when the timer ends' : 'Tap for a new word · Hold to unlock'}
              </span>
              {isPressing(lockedCategory, 'locked') && (
                <span className="hold-overlay" aria-hidden="true">
                  <img src={asset('/assets/ui/lock.png')} alt="" draggable="false" />
                  <span>Release to unlock</span>
                </span>
              )}
            </button>
          ) : (
            <div
              className="category-grid"
              style={{
                gridTemplateColumns: selected.length === 1 ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
              }}
            >
              {selected.map((id) => {
                const category = CATEGORY_BY_ID[id];
                const active = currentCategory === id;
                const pressing = isPressing(id, 'category');
                return (
                  <button
                    key={id}
                    type="button"
                    className={`category-btn${active ? ' is-active' : ''}${pressing ? ' is-pressing' : ''}`}
                    onPointerDown={(event) => onCategoryPointerDown(id, event)}
                    onPointerUp={() => onCategoryPointerUp(id)}
                    onPointerCancel={() => cancelPress(id, 'category')}
                    onKeyDown={(event) => onCategoryKeyDown(id, event)}
                    onKeyUp={(event) => onCategoryKeyUp(id, event)}
                    onBlur={() => cancelPress(id, 'category')}
                    onContextMenu={(event) => event.preventDefault()}
                    aria-pressed={active}
                    aria-label={`${id} category. ${
                      timed
                        ? 'Press to choose which category gives the next suggestion.'
                        : 'Press for a new word. Hold for half a second to lock this category.'
                    }`}
                    title={
                      timed
                        ? 'Choose this category for the next round'
                        : 'Tap for a new word · Hold to lock'
                    }
                  >
                    <img
                      className="category-icon"
                      src={iconSrc(category.icon)}
                      alt=""
                      draggable="false"
                    />
                    <span className="category-label">{id}</span>
                    {pressing && (
                      <span className="hold-overlay" aria-hidden="true">
                        <img src={asset('/assets/ui/lock.png')} alt="" draggable="false" />
                        <span>Lock</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {categoryMenuOpen && (
          <div className="overlay">
            <div
              className="picker-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="picker-title"
            >
              <header className="panel-head">
                <button
                  type="button"
                  className="panel-back"
                  onClick={closeCategoryMenu}
                  aria-label="Done choosing categories"
                  autoFocus
                >
                  <img src={asset('/assets/ui/back.png')} alt="" draggable="false" />
                </button>
                <span className="panel-title" id="picker-title">
                  Choose categories
                </span>
              </header>

              <div className="picker-body">
                <div className="picker-meta">
                  <span>
                    Selected: <strong>{selected.length}/{MAX_CATEGORIES}</strong>
                  </span>
                  <span className="picker-meta-hint">Saved on this device</span>
                </div>

                <div className="picker-grid">
                  {CATEGORIES.map((category) => {
                    const isSelected = selected.includes(category.id);
                    return (
                      <button
                        key={category.id}
                        type="button"
                        className={`picker-tile${isSelected ? ' is-selected' : ''}${
                          shakeId === category.id ? ' is-shaking' : ''
                        }`}
                        aria-pressed={isSelected}
                        aria-label={`${category.id}${isSelected ? ', shown on main screen' : ', hidden'}`}
                        onClick={() => toggleCategory(category.id)}
                      >
                        <img src={iconSrc(category.icon)} alt="" draggable="false" />
                        <span className="picker-label">{category.id}</span>
                        <span className="picker-check" aria-hidden="true">
                          {isSelected ? '✓' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p
                  className={`picker-message${pickerMessage ? ' is-warning' : ''}`}
                  role="status"
                  aria-live="polite"
                >
                  {pickerMessage || 'Pick 1 to 10 categories. Your buttons update right away.'}
                </p>

                <button
                  type="button"
                  className="games-open-btn"
                  onClick={openGames}
                  title="Open improv games by category"
                >
                  <span className="games-open-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" focusable="false">
                      <path
                        d="M12 2.5l2.6 6.2 6.7.5-5.1 4.3 1.6 6.5L12 16.6 6.2 20l1.6-6.5L2.7 9.2l6.7-.5L12 2.5Z"
                        fill="currentColor"
                      />
                    </svg>
                  </span>
                  <span className="sound-toggle-label">
                    <span className="sound-toggle-title">Improv games</span>
                    <span className="sound-toggle-state">{ALL_GAME_CATEGORIES.length} categories</span>
                  </span>
                  <span className="games-open-arrow" aria-hidden="true">
                    ›
                  </span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={soundOn}
                  className={`sound-toggle${soundOn ? '' : ' is-off'}`}
                  onClick={toggleSound}
                  title={soundOn ? 'Turn sound effects off' : 'Turn sound effects on'}
                >
                  <span className="sound-toggle-icon">
                    <SpeakerIcon muted={!soundOn} />
                  </span>
                  <span className="sound-toggle-label">
                    <span className="sound-toggle-title">Sound effects</span>
                    <span className="sound-toggle-state">{soundOn ? 'On' : 'Off'}</span>
                  </span>
                  <span className="toggle-track" aria-hidden="true">
                    <span className="toggle-thumb" />
                  </span>
                </button>

                <button
                  type="button"
                  className="games-open-btn help-open-btn"
                  onClick={openHelp}
                  title="How to use Sokkyo"
                >
                  <span className="games-open-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" focusable="false">
                      <path
                        d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm.1 15.6a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6Zm1.5-6.1c-.8.6-1.1 1-1.1 1.9h-2.1c0-1.7.6-2.5 1.8-3.3.7-.5 1-.9 1-1.5 0-.8-.6-1.3-1.5-1.3-.9 0-1.6.5-1.9 1.4L7.7 8c.5-1.9 2-2.9 4.1-2.9 2.3 0 3.9 1.4 3.9 3.4 0 1.3-.6 2.1-2.1 3Z"
                        fill="currentColor"
                      />
                    </svg>
                  </span>
                  <span className="sound-toggle-label">
                    <span className="sound-toggle-title">Help</span>
                    <span className="sound-toggle-state">How to use Sokkyo</span>
                  </span>
                  <span className="games-open-arrow" aria-hidden="true">
                    ›
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {helpOpen && (
          <div className="overlay help-overlay">
            <div
              className="help-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="help-title"
            >
              <header className="panel-head">
                <button
                  type="button"
                  className="panel-back"
                  onClick={closeHelp}
                  aria-label="Back to the menu"
                  autoFocus
                >
                  <img src={asset('/assets/ui/back.png')} alt="" draggable="false" />
                </button>
                <span className="panel-title" id="help-title">
                  Help
                </span>
              </header>

              <div className="games-body help-body">
                <p className="games-intro">
                  Sokkyo is a simple improv suggestion app for actors, teachers and practice groups.
                  It gives you a place, a character or a word in one tap.
                </p>

                <section className="game-section">
                  <h3 className="game-section-title">Touch mode</h3>
                  <ul className="game-steps help-list">
                    <li className="game-step">
                      <strong>Get a suggestion:</strong> tap a category button, such as Location or
                      Emotion. The suggestion shows in the middle of the screen.
                    </li>
                    <li className="game-step">
                      <strong>Random suggestion:</strong> tap the middle of the screen, or the
                      “Tap here for a random suggestion” text. You get a suggestion from another
                      selected category.
                    </li>
                    <li className="game-step">
                      <strong>Lock a category:</strong> press and hold a category button for half a
                      second. It becomes one big locked button.
                    </li>
                    <li className="game-step">
                      <strong>Unlock it:</strong> press and hold the big locked button for half a
                      second. Tap it for a new suggestion from the same category.
                    </li>
                  </ul>
                </section>

                <section className="game-section">
                  <h3 className="game-section-title">Timed mode</h3>
                  <ul className="game-steps help-list">
                    <li className="game-step">
                      Tap the stopwatch in the top right corner. Pick a length, then tap Confirm.
                    </li>
                    <li className="game-step">
                      The timer counts down on the dial. When it reaches zero, a new suggestion
                      appears and a new round starts.
                    </li>
                    <li className="game-step">
                      Tap a category to choose which category gives the next suggestion.
                    </li>
                    <li className="game-step">
                      Tap the touch icon in the top right corner to go back to touch mode.
                    </li>
                  </ul>
                </section>

                <section className="game-section">
                  <h3 className="game-section-title">Categories</h3>
                  <ul className="game-steps help-list">
                    <li className="game-step">
                      Tap the menu icon in the top left corner, then pick 1 to 10 categories. Your
                      choice is saved on this device.
                    </li>
                    <li className="game-step">
                      <strong>Famous:</strong> shows a person with a photo, their region, and why
                      they are famous or infamous. The app gives famous and infamous people in a
                      50/50 mix.
                    </li>
                  </ul>
                </section>

                <section className="game-section">
                  <h3 className="game-section-title">Improv games</h3>
                  <ul className="game-steps help-list">
                    <li className="game-step">
                      Tap the menu icon in the top left corner, then tap Improv games. Pick a
                      category and a game to see a video, the steps and a sample play script. Use
                      the search box to find any game by name or word.
                    </li>
                  </ul>
                </section>

                <section className="game-section">
                  <h3 className="game-section-title">Sound effects</h3>
                  <ul className="game-steps help-list">
                    <li className="game-step">
                      Tap the menu icon in the top left corner, then tap Sound effects to turn the
                      sounds on or off. The setting is saved for this device.
                    </li>
                  </ul>
                </section>
              </div>
            </div>
          </div>
        )}

        {gamesOpen && (
          <div className="overlay games-overlay">
            <div
              className="games-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="games-title"
            >
              <header className="panel-head">
                <button
                  type="button"
                  className="panel-back"
                  onClick={handleGamesBack}
                  aria-label={
                    selectedGame
                      ? 'Back to the game list'
                      : selectedGameCategory
                        ? 'Back to improv game categories'
                        : 'Close improv games'
                  }
                  autoFocus
                >
                  <img src={asset('/assets/ui/back.png')} alt="" draggable="false" />
                </button>
                <span className="panel-title" id="games-title">
                  {selectedGame
                    ? selectedGame.name
                    : selectedGameCategory
                      ? selectedGameCategory.name
                      : 'Improv games'}
                </span>
              </header>

              <div className="games-body" ref={gamesBodyRef}>
                {selectedGame && selectedGameCategory ? (
                  <div className="game-detail">
                    <p className="games-intro game-detail-desc">{selectedGame.desc}</p>

                    {selectedGame.video && (
                      <>
                        <div className="game-video-wrap">
                          <iframe
                            className="game-video"
                            src={`https://www.youtube.com/embed/${selectedGame.video.id}`}
                            title={`${selectedGame.name} video: ${selectedGame.video.title}`}
                            loading="lazy"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                            referrerPolicy="strict-origin-when-cross-origin"
                          />
                        </div>
                        <p className="game-video-caption">
                          Video: {selectedGame.video.title}
                        </p>
                        <a
                          className="game-video-link"
                          href={`https://www.youtube.com/watch?v=${selectedGame.video.id}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open this video on YouTube
                        </a>
                      </>
                    )}

                    {selectedGame.steps && selectedGame.steps.length > 0 && (
                      <section className="game-section">
                        <h3 className="game-section-title">How to play</h3>
                        <ol className="game-steps">
                          {selectedGame.steps.map((step, index) => (
                            <li key={index} className="game-step">
                              {step}
                            </li>
                          ))}
                        </ol>
                      </section>
                    )}

                    {selectedGame.script && selectedGame.script.length > 0 && (
                      <section className="game-section">
                        <h3 className="game-section-title">Sample play script</h3>
                        <div className="script-list">
                          {selectedGame.script.map((entry, index) => (
                            <p key={index} className="script-line">
                              <span className="script-who">{entry.who}</span>
                              <span className="script-text">{entry.line}</span>
                            </p>
                          ))}
                        </div>
                      </section>
                    )}

                    {selectedGame.url && (
                      <a
                        className="game-video-link"
                        href={selectedGame.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Read this game on Improv Encyclopedia
                      </a>
                    )}

                    <button
                      type="button"
                      className="games-all-btn"
                      onClick={() => setOpenGameName(null)}
                    >
                      Back to {selectedGameCategory.name}
                    </button>
                  </div>
                ) : selectedGameCategory ? (
                  <>
                    <p className="games-intro">{selectedGameCategory.blurb}</p>
                    <ol className="game-list">
                      {selectedGameCategory.games.map((game, index) => (
                        <li key={game.name}>
                          <button
                            type="button"
                            className="game-card"
                            onClick={() => openGame(selectedGameCategory.id, game.name)}
                            aria-label={`${game.name}. Open instructions, a sample script and a video.`}
                          >
                            <span className="game-number" aria-hidden="true">
                              {index + 1}
                            </span>
                            <span className="game-copy">
                              <span className="game-name">{game.name}</span>
                              <span className="game-desc">{snippet(game.desc, 160)}</span>
                            </span>
                            <span className="game-open-arrow" aria-hidden="true">
                              ›
                            </span>
                          </button>
                        </li>
                      ))}
                    </ol>
                    <button
                      type="button"
                      className="games-all-btn"
                      onClick={() => setGameCategoryId(null)}
                    >
                      All categories
                    </button>
                  </>
                ) : (
                  <>
                    <div className="games-search">
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        placeholder="Search all games..."
                        aria-label="Search improv games"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          className="games-search-clear"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear search"
                        >
                          ×
                        </button>
                      )}
                    </div>

                    {trimmedQuery ? (
                      <>
                        <p className="games-intro">
                          {searchResults.length === 0
                            ? `No games match "${trimmedQuery}".`
                            : `${searchResults.length} game${searchResults.length === 1 ? '' : 's'} match "${trimmedQuery}".`}
                        </p>
                        <ol className="game-list">
                          {searchResults.map(({ categoryId, categoryName, game }, index) => (
                            <li key={`${categoryId}-${game.name}`}>
                              <button
                                type="button"
                                className="game-card"
                                onClick={() => openGame(categoryId, game.name)}
                                aria-label={`${game.name}, ${categoryName}. Open the description.`}
                              >
                                <span className="game-number" aria-hidden="true">
                                  {index + 1}
                                </span>
                                <span className="game-copy">
                                  <span className="game-name">{game.name}</span>
                                  <span className="game-category-tag">{categoryName}</span>
                                  <span className="game-desc">{snippet(game.desc)}</span>
                                </span>
                                <span className="game-open-arrow" aria-hidden="true">
                                  ›
                                </span>
                              </button>
                            </li>
                          ))}
                        </ol>
                      </>
                    ) : (
                      <>
                        <p className="games-intro">
                          Pick a category to see games. Try them at a rehearsal or a jam.
                        </p>
                        <div className="games-grid">
                          {IMPROV_GAME_CATEGORIES.map((category) => (
                            <button
                              key={category.id}
                              type="button"
                              className="games-tile"
                              onClick={() => setGameCategoryId(category.id)}
                            >
                              <span className="games-tile-name">{category.name}</span>
                              <span className="games-tile-meta">
                                {category.games.length} games
                              </span>
                            </button>
                          ))}
                        </div>
                        <p className="games-group-title">
                          Improv Encyclopedia · {ENCYCLOPEDIA_GAMES.length} games
                        </p>
                        <div className="games-grid">
                          {ENCYCLOPEDIA_CATEGORIES.map((category) => (
                            <button
                              key={category.id}
                              type="button"
                              className="games-tile"
                              onClick={() => setGameCategoryId(category.id)}
                            >
                              <span className="games-tile-name">{category.name}</span>
                              <span className="games-tile-meta">
                                {category.games.length} games
                              </span>
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {timerMenuOpen && (
          <div className="overlay timer-overlay">
            <div
              className="timer-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="timer-title"
            >
              <div className="timer-inner">
                <header className="timer-head">
                  <span className="timer-eyebrow">Sokkyo timed mode</span>
                  <h2 id="timer-title">Select your interval</h2>
                </header>

                <div className="timer-display" aria-live="polite" aria-atomic="true">
                  <span className="timer-value">{menuDraft}</span>
                  <span className="timer-unit">seconds</span>
                </div>

                <div className="timer-steps" role="group" aria-label="Adjust the interval">
                  {STEP_AMOUNTS.map((amount) => {
                    const isMinus = amount < 0;
                    const label = `${isMinus ? '−' : '+'} ${Math.abs(amount)} seconds`;
                    const disabled = isMinus
                      ? menuDraft <= MIN_INTERVAL
                      : menuDraft >= MAX_INTERVAL;
                    return (
                      <button
                        key={amount}
                        type="button"
                        className={`step-btn${isMinus ? ' is-minus' : ' is-plus'}`}
                        onClick={() => adjustDraft(amount)}
                        disabled={disabled}
                        aria-label={label}
                      >
                        {isMinus ? '−' : '+'} {Math.abs(amount)}
                      </button>
                    );
                  })}
                </div>

                <p className="timer-help">
                  The suggestion changes when the timer reaches zero.
                </p>

                <div className="timer-actions">
                  <button type="button" className="timer-action is-cancel" onClick={cancelTimerMenu}>
                    <img src={asset('/assets/ui/cancel.png')} alt="" draggable="false" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="button"
                    className="timer-action is-confirm"
                    onClick={confirmTimerMenu}
                    autoFocus
                  >
                    <img src={asset('/assets/ui/confirm.png')} alt="" draggable="false" />
                    <span>Confirm</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
