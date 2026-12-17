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

// ---------- Helpers ----------
const app = document.getElementById('app');
let keyHandler = null;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function view(html, onKey = null) {
  app.innerHTML = html;
  keyHandler = onKey;
}

const nounLabel = (n) => `<span class="art-${n.article}">${n.article}</span> ${esc(n.word)}`;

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
function renderHome() {
  const due = dueCards(NOUNS, store.cards, Date.now(), Infinity).length;
  view(`
    <h1>Willkommen! 👋</h1>
    <p class="lead">Pick a mode and practise a little every day. ${due} flashcard${due === 1 ? ' is' : 's are'} due for review.</p>
    <div class="grid">
      ${modeCard('flashcards', '🗂️', 'Flashcards', 'Spaced repetition for nouns with their articles.')}
      ${modeCard('articles', '🎯', 'Der · Die · Das', 'Guess the gender of a noun. Build a streak.')}
      ${modeCard('quiz', '❓', 'Vocabulary quiz', 'Multiple-choice translation, both directions.')}
      ${modeCard('verbs', '✍️', 'Verb conjugation', 'Type the present-tense form of common verbs.')}
      ${modeCard('progress', '📈', 'Progress', 'See your boxes, accuracy and streak.')}
    </div>
  `);
}

const modeCard = (route, icon, title, desc) => `
  <a class="card mode-card" href="#${route}">
    <div class="icon">${icon}</div>
    <h2>${title}</h2>
    <p>${desc}</p>
  </a>`;

// ---------- Flashcards ----------
function renderFlashcards() {
  const session = dueCards(NOUNS, store.cards, Date.now(), 20);
  const total = session.length;
  let i = 0;
  let flipped = false;
  let known = 0;

  if (!total) {
    const next = Math.min(...NOUNS.map((n) => store.cards[n.id]?.due ?? 0));
    view(`
      <div class="card done">
        <div class="emoji">🎉</div>
        <h2>Nothing due right now</h2>
        <p class="lead">Next card is due ${new Date(next).toLocaleString()}.</p>
        <button class="primary" id="practice-all">Practise anyway</button>
      </div>`);
    document.getElementById('practice-all').onclick = () => practiceAll();
    return;
  }

  function practiceAll() {
    session.splice(0, session.length, ...shuffle(NOUNS).slice(0, 20));
    draw();
  }

  function draw() {
    if (i >= session.length) {
      view(`
        <div class="card done">
          <div class="emoji">✅</div>
          <h2>Session complete</h2>
          <p class="lead">You knew ${known} of ${session.length} cards.</p>
          <div class="actions">
            <button class="primary" id="again">Another round</button>
            <a class="btn" href="#home">Home</a>
          </div>
        </div>`, (e) => { if (e.key === 'Enter') renderFlashcards(); });
      document.getElementById('again').onclick = renderFlashcards;
      return;
    }
    const n = session[i];
    const box = store.cards[n.id]?.box ?? 0;
    view(`
      <div class="stage">
        <div class="meta"><span>Card ${i + 1} / ${session.length}</span><span>Box ${box} of ${MAX_BOX} · ${esc(n.category)}</span></div>
        <div class="progress-bar"><div style="width:${(i / session.length) * 100}%"></div></div>
        <div class="card big-card" id="fc">
          <div class="word">${nounLabel(n)}</div>
          ${flipped
            ? `<div class="answer">${esc(n.english)}</div><div class="sub">Plural: ${n.plural === '—' ? 'no plural' : `die ${esc(n.plural)}`}</div>`
            : '<div class="hint">Click or press Space to reveal</div>'}
        </div>
        <div class="actions">
          ${flipped
            ? '<button class="bad" id="no">✗ Didn’t know (1)</button><button class="good" id="yes">✓ Knew it (2)</button>'
            : '<button class="primary" id="flip">Show answer</button>'}
        </div>
      </div>`, onKey);
    document.getElementById('fc').onclick = flip;
    document.getElementById('flip')?.addEventListener('click', flip);
    document.getElementById('no')?.addEventListener('click', () => grade(false));
    document.getElementById('yes')?.addEventListener('click', () => grade(true));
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

  function next() {
    current = pickRandom(NOUNS.filter((n) => n !== current));
    answered = false;
    view(`
      <div class="stage">
        <div class="meta"><span>Current streak: <strong id="st">${streak}</strong></span><span>Best: ${store.stats.articles?.best ?? 0}</span></div>
        <div class="card big-card">
          <div class="word">___ ${esc(current.word)}</div>
          <div class="sub">${esc(current.english)}</div>
        </div>
        <div class="actions article-btns">
          <button data-article="der">der (1)</button>
          <button data-article="die">die (2)</button>
          <button data-article="das">das (3)</button>
        </div>
        <div class="feedback" id="fb"></div>
      </div>`, onKey);
    app.querySelectorAll('[data-article]').forEach((b) => { b.onclick = () => answer(b.dataset.article); });
  }

  function answer(article) {
    if (answered) return;
    answered = true;
    const ok = article === current.article;
    streak = ok ? streak + 1 : 0;
    recordAnswer('articles', ok, ok ? streak : null);
    app.querySelectorAll('[data-article]').forEach((b) => {
      b.disabled = true;
      if (b.dataset.article === current.article) b.classList.add('is-correct');
      else if (b.dataset.article === article) b.classList.add('is-wrong');
    });
    app.querySelector('.word').innerHTML = nounLabel(current);
    document.getElementById('st').textContent = streak;
    const fb = document.getElementById('fb');
    fb.className = `feedback ${ok ? 'ok' : 'no'}`;
    fb.textContent = ok ? 'Richtig!' : `Falsch: it's "${current.article} ${current.word}".`;
    const nextBtn = document.createElement('button');
    nextBtn.className = 'primary';
    nextBtn.id = 'next';
    nextBtn.style.marginLeft = '12px';
    nextBtn.textContent = 'Next → (Enter)';
    nextBtn.onclick = next;
    fb.append(' ', nextBtn);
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

  function draw() {
    if (i >= questions.length) {
      const pct = Math.round((score / questions.length) * 100);
      recordBest('quiz', pct);
      view(`
        <div class="card done">
          <div class="emoji">${pct >= 80 ? '🏆' : pct >= 50 ? '👍' : '💪'}</div>
          <h2>${score} / ${questions.length} correct</h2>
          <p class="lead">${pct >= 80 ? 'Ausgezeichnet!' : pct >= 50 ? 'Gut gemacht!' : 'Weiter üben!'}</p>
          <div class="actions"><button class="primary" id="again">Try again</button><a class="btn" href="#home">Home</a></div>
        </div>`, (e) => { if (e.key === 'Enter') start(); });
      document.getElementById('again').onclick = start;
      return;
    }
    answered = false;
    const q = questions[i];
    const deEn = direction === 'de-en';
    const prompt = deEn ? nounLabel(q) : esc(q.english);
    const correct = deEn ? q.english : `${q.article} ${q.word}`;
    const pool = NOUNS.map((n) => (deEn ? n.english : `${n.article} ${n.word}`));
    const options = buildChoices(correct, pool, 4);

    view(`
      <div class="stage">
        <div class="toolbar">
          <span class="meta" style="width:auto">Question ${i + 1} / ${questions.length} · Score&nbsp;<span id="score">${score}</span></span>
          <select class="select" id="dir" aria-label="Direction">
            <option value="de-en" ${deEn ? 'selected' : ''}>German → English</option>
            <option value="en-de" ${!deEn ? 'selected' : ''}>English → German</option>
          </select>
        </div>
        <div class="progress-bar"><div style="width:${(i / questions.length) * 100}%"></div></div>
        <div class="card big-card" style="cursor:default"><div class="word">${prompt}</div></div>
        <div class="choices">
          ${options.map((o, k) => `<button data-opt="${esc(o)}"><span class="num">${k + 1}</span>${esc(o)}</button>`).join('')}
        </div>
        <div class="feedback" id="fb"></div>
      </div>`, onKey);

    document.getElementById('dir').onchange = (e) => { direction = e.target.value; start(); };
    const buttons = [...app.querySelectorAll('[data-opt]')];
    buttons.forEach((b) => { b.onclick = () => answer(b, buttons, correct); });

    function onKey(e, typing) {
      if (typing) return;
      const k = Number(e.key);
      if (!answered && k >= 1 && k <= buttons.length) answer(buttons[k - 1], buttons, correct);
      else if (answered && e.key === 'Enter') { i += 1; draw(); }
    }
  }

  function answer(btn, buttons, correct) {
    if (answered) return;
    answered = true;
    const ok = btn.dataset.opt === correct;
    if (ok) score += 1;
    document.getElementById('score').textContent = score;
    recordAnswer('quiz', ok);
    buttons.forEach((b) => {
      b.disabled = true;
      if (b.dataset.opt === correct) b.classList.add('is-correct');
      else if (b === btn) b.classList.add('is-wrong');
    });
    const fb = document.getElementById('fb');
    fb.className = `feedback ${ok ? 'ok' : 'no'}`;
    fb.innerHTML = `${ok ? 'Richtig!' : `Answer: ${esc(correct)}`} <button id="next" class="primary" style="margin-left:12px">Next →</button>`;
    document.getElementById('next').onclick = () => { i += 1; draw(); };
  }

  start();
}

// ---------- Verbs ----------
function renderVerbs() {
  let verb = null;
  let p = 0;
  let checked = false;
  let filter = 'all';

  function next() {
    const pool = filter === 'all' ? VERBS : VERBS.filter((v) => v.infinitive === filter);
    verb = pickRandom(pool);
    p = Math.floor(Math.random() * PRONOUNS.length);
    checked = false;
    view(`
      <div class="stage">
        <div class="toolbar">
          <span class="meta" style="width:auto">Accuracy: ${accuracy('verbs')}</span>
          <select class="select" id="vf" aria-label="Verb">
            <option value="all">All verbs</option>
            ${VERBS.map((v) => `<option value="${v.infinitive}" ${filter === v.infinitive ? 'selected' : ''}>${v.infinitive}</option>`).join('')}
          </select>
        </div>
        <div class="card big-card" style="cursor:default">
          <div class="sub">${esc(verb.infinitive)}: ${esc(verb.english)}</div>
          <div class="word" style="margin-top:10px">${esc(PRONOUNS[p])} <span style="color:var(--muted)">…</span></div>
        </div>
        <input class="answer-input" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type the verb form" />
        <div class="umlauts">${['ä', 'ö', 'ü', 'ß'].map((c) => `<button data-ch="${c}" type="button">${c}</button>`).join('')}</div>
        <div class="actions"><button class="primary" id="check">Check (Enter)</button></div>
        <div class="feedback" id="fb"></div>
      </div>`, onKey);

    const input = document.getElementById('ans');
    input.focus();
    document.getElementById('vf').value = filter;
    document.getElementById('vf').onchange = (e) => { filter = e.target.value; next(); };
    document.getElementById('check').onclick = check;
    app.querySelectorAll('[data-ch]').forEach((b) => {
      b.onclick = () => {
        const { selectionStart: s, selectionEnd: en, value } = input;
        input.value = value.slice(0, s) + b.dataset.ch + value.slice(en);
        input.focus();
        input.setSelectionRange(s + 1, s + 1);
      };
    });
  }

  function check() {
    if (checked) { next(); return; }
    const input = document.getElementById('ans');
    if (!input.value.trim()) return;
    checked = true;
    const expected = verb.forms[p];
    const ok = answersMatch(input.value, expected);
    recordAnswer('verbs', ok);
    input.classList.add(ok ? 'ok' : 'no');
    input.readOnly = true;
    const fb = document.getElementById('fb');
    fb.className = `feedback ${ok ? 'ok' : 'no'}`;
    const table = PRONOUNS.map((pr, k) => `${pr} ${verb.forms[k]}`).join(' · ');
    fb.innerHTML = `${ok ? 'Richtig!' : `Correct: ${esc(PRONOUNS[p])} <u>${esc(expected)}</u>`}<div class="sub" style="font-weight:400;color:var(--muted);margin-top:6px">${esc(table)}</div>`;
    document.getElementById('check').textContent = 'Next (Enter)';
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

function renderProgress() {
  const counts = Array(MAX_BOX + 1).fill(0);
  NOUNS.forEach((n) => { counts[(store.cards[n.id] ?? newCardState()).box] += 1; });
  const maxCount = Math.max(...counts, 1);
  const due = NOUNS.filter((n) => isDue(store.cards[n.id])).length;
  const mastered = counts[MAX_BOX];
  const totalAnswered = Object.values(store.stats).reduce((a, s) => a + (s.answered ?? 0), 0);

  view(`
    <h1>Your progress</h1>
    <p class="lead">Cards move up a box each time you know them, and drop back to box 0 when you don't.</p>
    <div class="stats">
      ${stat(`🔥 ${currentStreak(store.streak)}`, 'Day streak')}
      ${stat(totalAnswered, 'Answers given')}
      ${stat(`${mastered} / ${NOUNS.length}`, 'Words mastered')}
      ${stat(due, 'Cards due now')}
    </div>
    <div class="card" style="margin-bottom:16px">
      <h2>Flashcard boxes</h2>
      <div class="boxes">
        ${counts.map((c, b) => `
          <div class="box-col">
            <span class="count">${c}</span>
            <div class="box-bar" style="height:${(c / maxCount) * 100}%"></div>
            <span class="name">Box ${b}</span>
          </div>`).join('')}
      </div>
    </div>
    <div class="stats">
      ${stat(accuracy('flashcards'), 'Flashcard accuracy')}
      ${stat(accuracy('articles'), `Article accuracy · best streak ${store.stats.articles?.best ?? 0}`)}
      ${stat(accuracy('quiz'), `Quiz accuracy · best ${store.stats.quiz?.best ?? 0}%`)}
      ${stat(accuracy('verbs'), 'Verb accuracy')}
    </div>
    <button class="bad" id="reset">Reset all progress</button>
  `);
  document.getElementById('reset').onclick = () => {
    if (!confirm('Reset all progress? This cannot be undone.')) return;
    store.cards = {}; store.stats = {}; store.streak = null;
    save();
    renderProgress();
  };
}

const stat = (value, label) => `<div class="card stat"><div class="value">${value}</div><div class="label">${label}</div></div>`;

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
