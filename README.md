# Abbozle

Little apps I build so I don't have to pay for subscriptions.

**Live:** https://abby711.github.io/abbozle/

| App | What it is | Link |
| --- | --- | --- |
| Words | Free unlimited five-letter word game: six tries per word, no daily limit, hard mode, dark and high-contrast themes, stats and streaks, shareable results | [Play](https://abby711.github.io/abbozle/words/) |
| Word of the Day | A hand-picked word every day (366 of them): pronunciation with audio, meaning, example, origin story, past days, sharing | [Open](https://abby711.github.io/abbozle/word-of-the-day/) |

**Bigger projects in their own repos**

| Project | What it is | Link |
| --- | --- | --- |
| Inside the Canvas | Interactive explainers on how design tools work: curves, strokes, fill rules, booleans, pixels, auto-layout, snapping, blend modes | [Read](https://abby711.github.io/inside-the-canvas/) · [repo](https://github.com/abby711/inside-the-canvas) |
| Cutout | Background remover that runs on your device (transformers.js + WebGPU) | [Open](https://abby711.github.io/cutout/) · [repo](https://github.com/abby711/cutout) |
| Earshot | Speech-to-text with Whisper in the browser, with timestamps and SRT/VTT export | [Open](https://abby711.github.io/earshot/) · [repo](https://github.com/abby711/earshot) |

### How Word of the Day works

- The 366 words live in `word-of-the-day/words.js`, all written for Abbozle. The list order is the daily order, starting from 1 January 2026, so everyone sees the same word on the same date (it changes at midnight in your own time zone).
- Two free public APIs add extras when they're reachable; the page works fine without them:
  - [Free Dictionary API](https://dictionaryapi.dev/) (no key): IPA and recorded pronunciation audio. If there's no recording, the browser's built-in voice reads the word.
  - [wordoftheday.freeapi.me](https://wordoftheday.freeapi.me/) (unofficial, no key): Merriam-Webster's pick for today, shown as a small "Also today" box linking to their site.
- To swap a word, edit its line in `words.js`.

## How this repo is organized

Every app lives in its own folder and is plain HTML, CSS and JavaScript. There's no build step: GitHub Pages serves the files as they are.

```
abbozle/
├── index.html        ← home page that lists every app
├── README.md
├── words/            ← one folder per app
│   ├── index.html
│   ├── style.css
│   ├── game.js
│   └── words.js
└── word-of-the-day/
    ├── index.html
    ├── style.css
    ├── app.js
    └── words.js      ← the 366 daily words
```

## Adding a new app

1. Create a folder, e.g. `notes/`, with an `index.html` inside.
2. Open the root `index.html` and add an entry to the `APPS` list:
   ```js
   { name: 'Notes', path: 'notes/', tag: 'Tool', description: 'What it does.', icon: '📝' }
   ```
3. Give the new page its own search details: copy the `<title>`, `description`, `canonical` and `og:` tags from `words/index.html` and change the text and URLs.
4. Add the new URL to `sitemap.xml`.
5. Add a row to the table above, commit and push. It's live at `https://abby711.github.io/abbozle/notes/` a minute later.

## Running locally

Open `index.html` in a browser, or serve the folder so links behave exactly like GitHub Pages:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Publishing (one-time setup)

1. Push this folder to a public GitHub repo named `abbozle`.
2. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, pick `main` and `/ (root)`, then **Save**.
3. Every push to `main` updates the site automatically.

## Credits

- Words: word lists from the [`wordle-words`](https://www.npmjs.com/package/wordle-words) package (MIT, © 2022 Michael Chan). See `words/LICENSE-wordlist.txt`.
- Everything else: built by [abby711](https://github.com/abby711).
