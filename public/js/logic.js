// Pure, DOM-free logic so it can be unit-tested in Node.

// Leitner spaced repetition: box 0..5. Interval (in days) before a card is due again.
export const BOX_INTERVALS_DAYS = [0, 1, 2, 4, 8, 16];
export const MAX_BOX = BOX_INTERVALS_DAYS.length - 1;
const DAY_MS = 24 * 60 * 60 * 1000;

export function newCardState() {
  return { box: 0, due: 0, seen: 0, correct: 0 };
}

export function reviewCard(state, knewIt, now = Date.now()) {
  const s = { ...(state ?? newCardState()) };
  s.seen += 1;
  if (knewIt) {
    s.correct += 1;
    s.box = Math.min(s.box + 1, MAX_BOX);
  } else {
    s.box = 0;
  }
  s.due = now + BOX_INTERVALS_DAYS[s.box] * DAY_MS;
  return s;
}

export function isDue(state, now = Date.now()) {
  return !state || state.due <= now;
}

// Pick the due cards, lowest box first, then oldest due date.
export function dueCards(cards, progress, now = Date.now(), limit = 20) {
  return cards
    .filter((c) => isDue(progress[c.id], now))
    .sort((a, b) => {
      const pa = progress[a.id] ?? newCardState();
      const pb = progress[b.id] ?? newCardState();
      return pa.box - pb.box || pa.due - pb.due;
    })
    .slice(0, limit);
}

// Normalise a typed answer: trim, lowercase, accept ae/oe/ue/ss for ä/ö/ü/ß.
export function normalizeAnswer(s) {
  return s
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss');
}

export function answersMatch(given, expected) {
  return normalizeAnswer(given) === normalizeAnswer(expected);
}

export function shuffle(arr, rand = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Build a multiple-choice question with `n` options, one of them correct.
export function buildChoices(correct, pool, n = 4, rand = Math.random) {
  const distractors = shuffle(
    [...new Set(pool.filter((p) => p !== correct))],
    rand,
  ).slice(0, n - 1);
  return shuffle([correct, ...distractors], rand);
}

export function pickRandom(arr, rand = Math.random) {
  return arr[Math.floor(rand() * arr.length)];
}

// Days since epoch in local time, used for the daily streak.
export function dayNumber(ts = Date.now()) {
  const d = new Date(ts);
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / DAY_MS);
}

export function updateStreak(streak, now = Date.now()) {
  const today = dayNumber(now);
  const s = { count: 0, lastDay: null, ...(streak ?? {}) };
  if (s.lastDay === today) return s;
  s.count = s.lastDay === today - 1 ? s.count + 1 : 1;
  s.lastDay = today;
  return s;
}

// The streak to show: it lapses to 0 once a whole day has passed without practice.
export function currentStreak(streak, now = Date.now()) {
  if (!streak || streak.lastDay == null) return 0;
  return dayNumber(now) - streak.lastDay <= 1 ? streak.count : 0;
}
