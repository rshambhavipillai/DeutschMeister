import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  reviewCard, isDue, dueCards, answersMatch, normalizeAnswer,
  buildChoices, updateStreak, currentStreak, dayNumber, MAX_BOX, BOX_INTERVALS_DAYS,
} from '../public/js/logic.js';
import { NOUNS, VERBS, PRONOUNS } from '../public/js/data.js';

const DAY = 86400000;

test('reviewCard promotes on success and resets on failure', () => {
  const now = 1_000_000;
  let s = reviewCard(undefined, true, now);
  assert.equal(s.box, 1);
  assert.equal(s.due, now + BOX_INTERVALS_DAYS[1] * DAY);
  s = reviewCard(s, true, now);
  assert.equal(s.box, 2);
  s = reviewCard(s, false, now);
  assert.equal(s.box, 0);
  assert.equal(s.seen, 3);
  assert.equal(s.correct, 2);
});

test('reviewCard caps at the top box', () => {
  let s;
  for (let i = 0; i < 20; i++) s = reviewCard(s, true, 0);
  assert.equal(s.box, MAX_BOX);
});

test('dueCards returns unseen and overdue cards, lowest box first', () => {
  const cards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const progress = {
    a: { box: 3, due: 10, seen: 3, correct: 3 }, // due earliest, but highest box
    b: { box: 1, due: 500, seen: 1, correct: 1 }, // not due yet
    d: { box: 1, due: 90, seen: 1, correct: 1 }, // due latest, lower box
  };
  // Box order wins over due date, so this fails if sorting ignores boxes.
  assert.deepEqual(dueCards(cards, progress, 100).map((c) => c.id), ['c', 'd', 'a']);
  assert.equal(isDue(progress.b, 100), false);
});

test('answersMatch accepts umlaut substitutes and ignores case/space', () => {
  assert.ok(answersMatch('  Fährst ', 'fährst'));
  assert.ok(answersMatch('faehrst', 'fährst'));
  assert.ok(answersMatch('weiss', 'weiß'));
  assert.ok(!answersMatch('fahrst', 'fährst'));
  assert.equal(normalizeAnswer('Müssen'), 'muessen');
});

test('buildChoices contains the answer once and no duplicates', () => {
  const pool = ['a', 'b', 'c', 'd', 'e', 'a', 'b'];
  for (let i = 0; i < 50; i++) {
    const c = buildChoices('a', pool, 4);
    assert.equal(c.length, 4);
    assert.equal(new Set(c).size, 4);
    assert.equal(c.filter((x) => x === 'a').length, 1);
  }
});

test('updateStreak counts consecutive days', () => {
  const t0 = new Date(2026, 0, 10, 12).getTime();
  let s = updateStreak(null, t0);
  assert.equal(s.count, 1);
  s = updateStreak(s, t0 + 1000);
  assert.equal(s.count, 1);
  s = updateStreak(s, t0 + DAY);
  assert.equal(s.count, 2);
  s = updateStreak(s, t0 + 3 * DAY);
  assert.equal(s.count, 1);
  assert.equal(s.lastDay, dayNumber(t0 + 3 * DAY));
});

test('currentStreak lapses after a missed day', () => {
  const t0 = new Date(2026, 0, 10, 12).getTime();
  const s = updateStreak({ count: 4, lastDay: dayNumber(t0 - DAY) }, t0);
  assert.equal(s.count, 5);
  assert.equal(currentStreak(s, t0), 5);
  assert.equal(currentStreak(s, t0 + DAY), 5); // yesterday still counts
  assert.equal(currentStreak(s, t0 + 2 * DAY), 0);
  assert.equal(currentStreak(null, t0), 0);
});

test('data is well-formed', () => {
  assert.equal(NOUNS.length, 60);
  assert.equal(VERBS.length, 16);
  const byWord = Object.fromEntries(NOUNS.map((n) => [n.word, n.article]));
  assert.equal(byWord.Mädchen, 'das');
  assert.equal(byWord.Hund, 'der');
  assert.equal(byWord.Katze, 'die');
  const ids = new Set(NOUNS.map((n) => n.id));
  assert.equal(ids.size, NOUNS.length, 'noun ids unique');
  for (const n of NOUNS) assert.ok(['der', 'die', 'das'].includes(n.article), n.id);
  for (const v of VERBS) assert.equal(v.forms.length, PRONOUNS.length, v.infinitive);
  assert.equal(new Set(NOUNS.map((n) => n.english)).size, NOUNS.length, 'english glosses unique');
});
