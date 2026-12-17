import { NOUNS, VERBS, PRONOUNS } from './data.js';
import {
  reviewCard, dueCards, answersMatch, buildChoices, pickRandom, shuffle,
  updateStreak, currentStreak, newCardState, MAX_BOX, isDue,
} from './logic.js';

// ---------- Storage ----------
const STORE_KEY = 'deutschmeister:v1';

function loadStore() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
    if (isObj(s)) {
      return {
        cards: isObj(s.cards) ? s.cards : {},
        stats: isObj(s.stats) ? s.stats : {},
        streak: isObj(s.streak) ? s.streak : null,
      };
    }
  } catch { /* ignore corrupt storage */ }
  return { cards: {}, stats: {}, streak: null };
}

const store = loadStore();

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch (err) {
    // Storage full, blocked or unavailable: keep practising in memory.
    console.warn('DeutschMeister: could not save progress', err);
  }
  renderStreak();
}

const modeStats = (mode) => (store.stats[mode] ??= { answered: 0, correct: 0, best: 0 });

// Records an answer and, optionally, a new best score, in a single save.
function recordAnswer(mode, correct, best = null) {
  const s = modeStats(mode);
  s.answered += 1;
  if (correct) s.correct += 1;
  if (best !== null) s.best = Math.max(s.best ?? 0, best);
  store.streak = updateStreak(store.streak);
  save();
}

function recordBest(mode, value) {
  const s = modeStats(mode);
  s.best = Math.max(s.best ?? 0, value);
  save();
}

// ---------- DOM helpers ----------
// Every element is built with createElement, and every piece of text is
// appended as a text node, so nothing is ever parsed as HTML.
const app = document.getElementById('app');
let keyHandler = null;

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'style') Object.assign(el.style, value);
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key in el) el[key] = value;
    else el.setAttribute(key, value);
  }
  // append() turns strings into text nodes; numbers are converted to strings first.
  const kids = children.flat(Infinity).filter((c) => c != null && c !== false);
  el.append(...kids.map((c) => (c instanceof Node ? c : String(c))));
  return el;
}

function view(nodes, onKey = null) {
  app.replaceChildren(...[nodes].flat());
  keyHandler = onKey;
}

const nounLabel = (n) => [h('span', { class: `art-${n.article}` }, n.article), ' ', n.word];
const progressBar = (fraction) => h('div', { class: 'progress-bar' }, h('div', { style: { width: `${fraction * 100}%` } }));

function feedback(el, ok, ...content) {
  el.className = `feedback ${ok ? 'ok' : 'no'}`;
  el.replaceChildren(...content.flat());
}

function renderStreak() {
  const el = document.getElementById('streak');
  const c = currentStreak(store.streak);
  el.textContent = c ? `🔥 ${c} day${c === 1 ? '' : 's'}` : '';
}

document.addEventListener('keydown', (e) => {
  if (!keyHandler || e.metaKey || e.ctrlKey || e.altKey) return;
  const typing = e.target instanceof HTMLInputElement;
  keyHandler(e, typing);
});

// ---------- Home ----------
const modeCard = (route, icon, title, desc) => h('a', { class: 'card mode-card', href: `#${route}` },
  h('div', { class: 'icon' }, icon),
  h('h2', {}, title),
  h('p', {}, desc));

function renderHome() {
  const due = dueCards(NOUNS, store.cards, Date.now(), Infinity).length;
  view([
    h('h1', {}, 'Willkommen! 👋'),
    h('p', { class: 'lead' }, `Pick a mode and practise a little every day. ${due} flashcard${due === 1 ? ' is' : 's are'} due for review.`),
    h('div', { class: 'grid' },
      modeCard('flashcards', '🗂️', 'Flashcards', 'Spaced repetition for nouns with their articles.'),
      modeCard('articles', '🎯', 'Der · Die · Das', 'Guess the gender of a noun. Build a streak.'),
      modeCard('quiz', '❓', 'Vocabulary quiz', 'Multiple-choice translation, both directions.'),
      modeCard('verbs', '✍️', 'Verb conjugation', 'Type the present-tense form of common verbs.'),
      modeCard('progress', '📈', 'Progress', 'See your boxes, accuracy and streak.')),
  ]);
}

const doneCard = (emoji, title, lead, ...actions) => h('div', { class: 'card done' },
  h('div', { class: 'emoji' }, emoji),
  h('h2', {}, title),
  h('p', { class: 'lead' }, lead),
  actions.length ? h('div', { class: 'actions' }, ...actions) : null);

const homeLink = () => h('a', { class: 'btn', href: '#home' }, 'Home');

// ---------- Flashcards ----------
function renderFlashcards() {
  const session = dueCards(NOUNS, store.cards, Date.now(), 20);
  let i = 0;
  let flipped = false;
  let known = 0;

  if (!session.length) {
    const next = Math.min(...NOUNS.map((n) => store.cards[n.id]?.due ?? 0));
    view(doneCard('🎉', 'Nothing due right now', `Next card is due ${new Date(next).toLocaleString()}.`,
      h('button', { class: 'primary', id: 'practice-all', onclick: practiceAll }, 'Practise anyway')));
    return;
  }

  function practiceAll() {
    session.splice(0, session.length, ...shuffle(NOUNS).slice(0, 20));
    draw();
  }

  function draw() {
    if (i >= session.length) {
      view(doneCard('✅', 'Session complete', `You knew ${known} of ${session.length} cards.`,
        h('button', { class: 'primary', id: 'again', onclick: renderFlashcards }, 'Another round'), homeLink()),
      (e) => { if (e.key === 'Enter') renderFlashcards(); });
      return;
    }
    const n = session[i];
    const box = store.cards[n.id]?.box ?? 0;
    view(h('div', { class: 'stage' },
      h('div', { class: 'meta' },
        h('span', {}, `Card ${i + 1} / ${session.length}`),
        h('span', {}, `Box ${box} of ${MAX_BOX} · ${n.category}`)),
      progressBar(i / session.length),
      h('div', { class: 'card big-card', id: 'fc', onclick: flip },
        h('div', { class: 'word' }, nounLabel(n)),
        flipped
          ? [h('div', { class: 'answer' }, n.english),
            h('div', { class: 'sub' }, `Plural: ${n.plural === '—' ? 'no plural' : `die ${n.plural}`}`)]
          : h('div', { class: 'hint' }, 'Click or press Space to reveal')),
      h('div', { class: 'actions' },
        flipped
          ? [h('button', { class: 'bad', id: 'no', onclick: () => grade(false) }, '✗ Didn’t know (1)'),
            h('button', { class: 'good', id: 'yes', onclick: () => grade(true) }, '✓ Knew it (2)')]
          : h('button', { class: 'primary', id: 'flip', onclick: flip }, 'Show answer'))), onKey);
  }

  function flip() { if (!flipped) { flipped = true; draw(); } }

  function grade(knew) {
    const n = session[i];
    store.cards[n.id] = reviewCard(store.cards[n.id], knew);
    if (knew) known += 1;
    recordAnswer('flashcards', knew);
    i += 1;
    flipped = false;
    draw();
  }

  function onKey(e) {
    if (!flipped && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); flip(); }
    else if (flipped && e.key === '1') grade(false);
    else if (flipped && e.key === '2') grade(true);
  }

  draw();
}

// ---------- Der / Die / Das ----------
function renderArticles() {
  let streak = 0;
  let current = null;
  let answered = false;
  let els = {};

  function next() {
    current = pickRandom(NOUNS.filter((n) => n !== current));
    answered = false;
    els = {
      streak: h('strong', { id: 'st' }, streak),
      word: h('div', { class: 'word' }, `___ ${current.word}`),
      fb: h('div', { class: 'feedback', id: 'fb' }),
      buttons: ['der', 'die', 'das'].map((a, k) => h('button', { dataset: { article: a }, onclick: () => answer(a) }, `${a} (${k + 1})`)),
    };
    view(h('div', { class: 'stage' },
      h('div', { class: 'meta' },
        h('span', {}, 'Current streak: ', els.streak),
        h('span', {}, `Best: ${store.stats.articles?.best ?? 0}`)),
      h('div', { class: 'card big-card' }, els.word, h('div', { class: 'sub' }, current.english)),
      h('div', { class: 'actions article-btns' }, els.buttons),
      els.fb), onKey);
  }

  function answer(article) {
    if (answered) return;
    answered = true;
    const ok = article === current.article;
    streak = ok ? streak + 1 : 0;
    recordAnswer('articles', ok, ok ? streak : null);
    els.buttons.forEach((b) => {
      b.disabled = true;
      if (b.dataset.article === current.article) b.classList.add('is-correct');
      else if (b.dataset.article === article) b.classList.add('is-wrong');
    });
    els.word.replaceChildren(...nounLabel(current));
    els.streak.textContent = streak;
    const nextBtn = h('button', { class: 'primary next-btn', id: 'next', onclick: next }, 'Next → (Enter)');
    feedback(els.fb, ok, ok ? 'Richtig!' : `Falsch: it's "${current.article} ${current.word}".`, ' ', nextBtn);
    nextBtn.focus({ preventScroll: true });
  }

  function onKey(e) {
    const map = { 1: 'der', 2: 'die', 3: 'das' };
    if (!answered && map[e.key]) answer(map[e.key]);
    else if (answered && e.key === 'Enter') { e.preventDefault(); next(); }
  }

  next();
}

// ---------- Quiz ----------
function renderQuiz() {
  const LENGTH = 10;
  let direction = 'de-en';
  let questions = [];
  let i = 0;
  let score = 0;
  let answered = false;

  function start() {
    questions = shuffle(NOUNS).slice(0, LENGTH);
    i = 0; score = 0;
    draw();
  }

  function advance() { i += 1; draw(); }

  function draw() {
    if (i >= questions.length) {
      const pct = Math.round((score / questions.length) * 100);
      recordBest('quiz', pct);
      view(doneCard(pct >= 80 ? '🏆' : pct >= 50 ? '👍' : '💪', `${score} / ${questions.length} correct`,
        pct >= 80 ? 'Ausgezeichnet!' : pct >= 50 ? 'Gut gemacht!' : 'Weiter üben!',
        h('button', { class: 'primary', id: 'again', onclick: start }, 'Try again'), homeLink()),
      (e) => { if (e.key === 'Enter') start(); });
      return;
    }
    answered = false;
    const q = questions[i];
    const deEn = direction === 'de-en';
    const correct = deEn ? q.english : `${q.article} ${q.word}`;
    const pool = NOUNS.map((n) => (deEn ? n.english : `${n.article} ${n.word}`));
    const options = buildChoices(correct, pool, 4);

    const scoreEl = h('span', { id: 'score' }, score);
    const fb = h('div', { class: 'feedback', id: 'fb' });
    const buttons = options.map((o, k) => h('button', { onclick: () => answer(k) }, h('span', { class: 'num' }, k + 1), o));
    const select = h('select', { class: 'select', id: 'dir', 'aria-label': 'Direction', onchange: (e) => { direction = e.target.value; start(); } },
      h('option', { value: 'de-en' }, 'German → English'),
      h('option', { value: 'en-de' }, 'English → German'));
    select.value = direction;

    view(h('div', { class: 'stage' },
      h('div', { class: 'toolbar' },
        h('span', { class: 'meta meta-inline' }, `Question ${i + 1} / ${questions.length} · Score\u00a0`, scoreEl),
        select),
      progressBar(i / questions.length),
      h('div', { class: 'card big-card plain' }, h('div', { class: 'word' }, deEn ? nounLabel(q) : q.english)),
      h('div', { class: 'choices' }, buttons),
      fb), onKey);

    function answer(k) {
      if (answered) return;
      answered = true;
      const ok = options[k] === correct;
      if (ok) score += 1;
      scoreEl.textContent = score;
      recordAnswer('quiz', ok);
      buttons.forEach((b, j) => {
        b.disabled = true;
        if (options[j] === correct) b.classList.add('is-correct');
        else if (j === k) b.classList.add('is-wrong');
      });
      feedback(fb, ok, ok ? 'Richtig!' : `Answer: ${correct}`, ' ',
        h('button', { class: 'primary next-btn', id: 'next', onclick: advance }, 'Next →'));
    }

    function onKey(e, typing) {
      if (typing) return;
      const k = Number(e.key);
      if (!answered && k >= 1 && k <= buttons.length) answer(k - 1);
      else if (answered && e.key === 'Enter') advance();
    }
  }

  start();
}

// ---------- Verbs ----------
function renderVerbs() {
  let verb = null;
  let p = 0;
  let checked = false;
  let filter = 'all';
  let els = {};

  function next() {
    const pool = filter === 'all' ? VERBS : VERBS.filter((v) => v.infinitive === filter);
    verb = pickRandom(pool);
    p = Math.floor(Math.random() * PRONOUNS.length);
    checked = false;

    const input = h('input', {
      class: 'answer-input', id: 'ans', autocomplete: 'off', autocapitalize: 'off',
      placeholder: 'Type the verb form',
    });
    input.spellcheck = false;
    const select = h('select', { class: 'select', id: 'vf', 'aria-label': 'Verb', onchange: (e) => { filter = e.target.value; next(); } },
      h('option', { value: 'all' }, 'All verbs'),
      VERBS.map((v) => h('option', { value: v.infinitive }, v.infinitive)));
    select.value = filter;
    const insert = (ch) => () => {
      const { selectionStart: s, selectionEnd: e, value } = input;
      input.value = value.slice(0, s) + ch + value.slice(e);
      input.focus();
      input.setSelectionRange(s + 1, s + 1);
    };
    els = {
      input,
      check: h('button', { class: 'primary', id: 'check', onclick: check }, 'Check (Enter)'),
      fb: h('div', { class: 'feedback', id: 'fb' }),
    };

    view(h('div', { class: 'stage' },
      h('div', { class: 'toolbar' }, h('span', { class: 'meta meta-inline' }, `Accuracy: ${accuracy('verbs')}`), select),
      h('div', { class: 'card big-card plain' },
        h('div', { class: 'sub' }, `${verb.infinitive}: ${verb.english}`),
        h('div', { class: 'word spaced' }, `${PRONOUNS[p]} `, h('span', { class: 'muted' }, '…'))),
      input,
      h('div', { class: 'umlauts' }, ['ä', 'ö', 'ü', 'ß'].map((c) => h('button', { type: 'button', onclick: insert(c) }, c))),
      h('div', { class: 'actions' }, els.check),
      els.fb), onKey);
    input.focus();
  }

  function check() {
    if (checked) { next(); return; }
    const { input } = els;
    if (!input.value.trim()) return;
    checked = true;
    const expected = verb.forms[p];
    const ok = answersMatch(input.value, expected);
    recordAnswer('verbs', ok);
    input.classList.add(ok ? 'ok' : 'no');
    input.readOnly = true;
    const table = PRONOUNS.map((pr, k) => `${pr} ${verb.forms[k]}`).join(' · ');
    feedback(els.fb, ok,
      ok ? 'Richtig!' : [`Correct: ${PRONOUNS[p]} `, h('u', {}, expected)],
      h('div', { class: 'sub verb-table' }, table));
    els.check.textContent = 'Next (Enter)';
  }

  function onKey(e) {
    if (e.key === 'Enter') { e.preventDefault(); check(); }
  }

  next();
}

// ---------- Progress ----------
function accuracy(mode) {
  const s = store.stats[mode];
  if (!s || !s.answered) return '—';
  return `${Math.round((s.correct / s.answered) * 100)}%`;
}

const stat = (value, label) => h('div', { class: 'card stat' },
  h('div', { class: 'value' }, value),
  h('div', { class: 'label' }, label));

function renderProgress() {
  const counts = Array(MAX_BOX + 1).fill(0);
  NOUNS.forEach((n) => { counts[(store.cards[n.id] ?? newCardState()).box] += 1; });
  const maxCount = Math.max(...counts, 1);
  const due = NOUNS.filter((n) => isDue(store.cards[n.id])).length;
  const mastered = counts[MAX_BOX];
  const totalAnswered = Object.values(store.stats).reduce((a, s) => a + (s.answered ?? 0), 0);

  view([
    h('h1', {}, 'Your progress'),
    h('p', { class: 'lead' }, 'Cards move up a box each time you know them, and drop back to box 0 when you don\'t.'),
    h('div', { class: 'stats' },
      stat(`🔥 ${currentStreak(store.streak)}`, 'Day streak'),
      stat(totalAnswered, 'Answers given'),
      stat(`${mastered} / ${NOUNS.length}`, 'Words mastered'),
      stat(due, 'Cards due now')),
    h('div', { class: 'card boxes-card' },
      h('h2', {}, 'Flashcard boxes'),
      h('div', { class: 'boxes' }, counts.map((c, b) => h('div', { class: 'box-col' },
        h('span', { class: 'count' }, c),
        h('div', { class: 'box-bar', style: { height: `${(c / maxCount) * 100}%` } }),
        h('span', { class: 'name' }, `Box ${b}`))))),
    h('div', { class: 'stats' },
      stat(accuracy('flashcards'), 'Flashcard accuracy'),
      stat(accuracy('articles'), `Article accuracy · best streak ${store.stats.articles?.best ?? 0}`),
      stat(accuracy('quiz'), `Quiz accuracy · best ${store.stats.quiz?.best ?? 0}%`),
      stat(accuracy('verbs'), 'Verb accuracy')),
    h('button', { class: 'bad', id: 'reset', onclick: reset }, 'Reset all progress'),
  ]);

  function reset() {
    if (!confirm('Reset all progress? This cannot be undone.')) return;
    store.cards = {}; store.stats = {}; store.streak = null;
    save();
    renderProgress();
  }
}

// ---------- Router ----------
const ROUTES = {
  home: renderHome,
  flashcards: renderFlashcards,
  articles: renderArticles,
  quiz: renderQuiz,
  verbs: renderVerbs,
  progress: renderProgress,
};

function route() {
  const name = location.hash.slice(1) || 'home';
  const render = ROUTES[name] ?? renderHome;
  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.route === name));
  render();
  if (name !== 'verbs') app.focus({ preventScroll: true });
}

window.addEventListener('hashchange', route);
renderStreak();
route();
