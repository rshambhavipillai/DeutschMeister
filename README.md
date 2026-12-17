# DeutschMeister 🇩🇪

A small, dependency-free web app for learning German vocabulary and grammar.

![Home screen](screenshots/home.png)

## Features

| Mode | What it does |
| --- | --- |
| **Flashcards** | Nouns with their articles and plurals, scheduled with Leitner spaced repetition (boxes 0–5, review intervals of 0/1/2/4/8/16 days). |
| **Der · Die · Das** | Guess a noun's gender and build a streak. Articles are colour-coded (der = blue, die = pink, das = green). |
| **Vocabulary quiz** | 10-question multiple choice, German → English or English → German. |
| **Verb conjugation** | Type the present-tense form of 16 common verbs, irregulars included. `ae`/`oe`/`ue`/`ss` are accepted for `ä`/`ö`/`ü`/`ß`, and there are on-screen umlaut buttons. |
| **Progress** | Daily streak, words per box, accuracy per mode, and a reset button. |

Progress is saved in your browser's `localStorage`. There's no account and no backend.

Keyboard shortcuts: <kbd>Space</kbd> flips a card, <kbd>1</kbd>–<kbd>4</kbd> pick an answer, <kbd>Enter</kbd> goes to the next item.

## Running it

You need Node.js 18 or newer. There is nothing to install.

```bash
npm start
```

Then open <http://127.0.0.1:3000>. Set `PORT` or `HOST` to change where it listens, for example `PORT=8080 npm start`.

`public/` is plain static HTML/CSS/JS, so any static file server (or GitHub Pages) can serve it too.

## Tests

```bash
npm test
```

These run unit tests for the spaced-repetition logic, answer matching, streaks and data integrity with Node's built-in test runner.

## Project layout

```
public/
  index.html      app shell and navigation
  css/styles.css  styles (includes dark mode)
  js/app.js       UI, routing and all practice modes
  js/logic.js     pure logic: spaced repetition, answer checking, streaks
  js/data.js      nouns (article, plural, English, category) and verb tables
server.js         zero-dependency static file server
test/             node:test unit tests
```

## Adding vocabulary

Add rows to `RAW_NOUNS` in `public/js/data.js` as `[article, word, plural, english, category]`, or add verbs to `VERBS` with six present-tense forms (ich, du, er/sie/es, wir, ihr, sie/Sie). Run `npm test` afterwards to check the data.
