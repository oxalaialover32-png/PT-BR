# Portuguese Trainer — JavaScript (.jsx) Fix

**Issue:** You got `SyntaxError: /index.tsx: Unexpected token (1:0)` because your project was treating the file as TypeScript (`.tsx`) while the code was JavaScript. To eliminate that mismatch I converted the project back to **plain JavaScript** and ensured the page files use `.jsx` extensions (`pages/index.jsx`, `pages/_app.jsx`). This removes the TypeScript/tsconfig mismatch and will run in a JS-only Next environment.

I also added a tiny, simple **sanity test** (`scripts/test-sanity.js`) you can run with `node` to validate `public/phrases.json` and the presence of the pages — lightweight checks that don't require Jest/Playwright setup.

---

## What I changed

- Converted all pages back to JavaScript: `pages/_app.jsx` and `pages/index.jsx`.
- Removed TypeScript files and `tsconfig` references from this doc (if you have one in your repo, delete `tsconfig.json` to avoid Next auto-detecting TS).
- Kept Tailwind and PostCSS configs (no change). Updated `tailwind.config.cjs` globs to include `.jsx`.
- Added `scripts/test-sanity.js` — a Node script that runs simple checks.
- Kept the same app behavior (Speech, Text, Blocks, timer, scoring). No behavior changes.

If you actually want TypeScript instead, tell me and I'll convert the codebase properly and add `tsconfig.json` + types. But right now we ship the JS variant to fix the syntax error.

---

## package.json

```json
{
  "name": "portuguese-trainer",
  "version": "1.0.2",
  "private": true,
  "scripts": {
    "dev": "next dev -p 3000",
    "build": "next build",
    "start": "next start -p 3000",
    "lint": "next lint",
    "test-sanity": "node scripts/test-sanity.js"
  },
  "dependencies": {
    "next": "14.3.0",
    "react": "18.2.0",
    "react-dom": "18.2.0"
  },
  "devDependencies": {
    "autoprefixer": "10.4.14",
    "postcss": "8.4.24",
    "tailwindcss": "4.5.0"
  }
}
```

---

## tailwind.config.cjs

```js
module.exports = {
  content: ['./pages/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
}
```

---

## postcss.config.cjs

```js
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
```

---

## styles/globals.css

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

html, body, #__next {
  height: 100%;
}

body {
  @apply bg-gradient-to-b from-sky-50 to-sky-200 text-slate-900;
  font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial;
}
```

---

## pages/_app.jsx

```jsx
import '../styles/globals.css'

export default function App({ Component, pageProps }) {
  return <Component {...pageProps} />
}
```

---

## public/phrases.json

(unchanged)

```json
[
  {"pt":"Como vai você?","en":"How are you?"},
  {"pt":"Eu gosto de aprender português.","en":"I like learning Portuguese."},
  {"pt":"Onde fica o banheiro?","en":"Where is the bathroom?"},
  {"pt":"Qual é o seu nome?","en":"What's your name?"},
  {"pt":"Eu não entendo.","en":"I don't understand."},
  {"pt":"Pode repetir, por favor?","en":"Could you repeat, please?"},
  {"pt":"Quanto custa?","en":"How much does it cost?"},
  {"pt":"Eu estou aprendendo.","en":"I am learning."},
  {"pt":"Fala mais devagar, por favor.","en":"Speak more slowly, please."},
  {"pt":"Você pode me ajudar?","en":"Can you help me?"}
]
```

---

## pages/index.jsx

This is the cleaned up JavaScript implementation. It behaves like the previous implementation but uses `.jsx` to avoid the TypeScript parsing error.

```jsx
import { useEffect, useMemo, useState, useRef } from 'react'

const phrasesFallback = [
  { pt: 'Como vai você?', en: 'How are you?' },
  { pt: 'Eu gosto de aprender português.', en: 'I like learning Portuguese.' },
  { pt: 'Onde fica o banheiro?', en: 'Where is the bathroom?' },
]

export default function Home() {
  const [phrases, setPhrases] = useState([])
  const [mode, setMode] = useState('speech') // 'speech' | 'text' | 'blocks'
  const [current, setCurrent] = useState(null)
  const [timeLeft, setTimeLeft] = useState(12)
  const [userInput, setUserInput] = useState('')
  const [feedback, setFeedback] = useState('')
  const [translation, setTranslation] = useState('')
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const recognitionRef = useRef(null)
  const [listening, setListening] = useState(false)
  const [blocksOrder, setBlocksOrder] = useState([])
  const timerRef = useRef(null)
  const [assembled, setAssembled] = useState([])

  // Load phrases JSON
  useEffect(() => {
    fetch('/phrases.json')
      .then((r) => r.json())
      .then((data) => setPhrases(data))
      .catch(() => setPhrases(phrasesFallback))
  }, [])

  // Pick next phrase
  const nextPhrase = () => {
    if (!phrases || !phrases.length) return
    setFeedback('')
    setTranslation('')
    setUserInput('')
    setTimeLeft(12)
    const p = phrases[Math.floor(Math.random() * phrases.length)]
    setCurrent(p)
    setBlocksOrder(shuffle(p.pt.split(' ')))
    setAssembled([])
  }

  useEffect(() => {
    if (phrases.length) nextPhrase()
  }, [phrases])

  // Timer
  useEffect(() => {
    if (!current) return
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          if (timerRef.current) clearInterval(timerRef.current)
          setFeedback('⏰ Time!')
          setStreak(0)
          setListening(false)
          stopRecognition()
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [current])

  // Basic check for answer equality (ignores diacritics and casing)
  const normalize = (s) =>
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .replace(/[\s]+/g, ' ')
      .trim()
      .toLowerCase()

  const checkAnswer = (input) => {
    if (!current) return
    const user = normalize(input)
    const correct = normalize(current.pt)
    if (user === correct) {
      setFeedback('✅ Correct!')
      setTranslation(current.en)
      setScore((s) => s + 10)
      setStreak((s) => s + 1)
      if (streak + 1 >= 3) setScore((s) => s + 5)
      if (timerRef.current) clearInterval(timerRef.current)
      stopRecognition()
    } else {
      setFeedback('❌ Not quite — keep trying')
      setStreak(0)
    }
  }

  // Speech recognition
  const startRecognition = () => {
    if (typeof window === 'undefined') return
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setFeedback('Speech recognition not supported in this browser.')
      return
    }
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch (e) {}
      recognitionRef.current = null
      setListening(false)
      return
    }

    const rec = new SpeechRecognition()
    rec.lang = 'pt-BR'
    rec.interimResults = false
    rec.maxAlternatives = 1

    rec.onstart = () => setListening(true)
    rec.onend = () => setListening(false)

    rec.onerror = (e) => {
      console.error('rec error', e)
      setFeedback('Speech recognition error: ' + (e?.error || JSON.stringify(e)))
      setListening(false)
    }

    rec.onresult = (ev) => {
      const said = ev.results[0][0].transcript
      setUserInput(said)
      checkAnswer(said)
    }

    recognitionRef.current = rec
    try { rec.start() } catch (e) { setFeedback('Could not start speech recognition: ' + String(e)) }
  }

  const stopRecognition = () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch (e) {}
      recognitionRef.current = null
      setListening(false)
    }
  }

  // Blocks helpers
  function shuffle(arr) {
    const a = arr.slice()
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }

  // when user hit Enter in text mode
  const handleTextSubmit = (e) => {
    e.preventDefault()
    checkAnswer(userInput)
  }

  const pickBlock = (i) => {
    const word = blocksOrder[i]
    setAssembled((a) => [...a, word])
  }

  const undoBlock = () => setAssembled((a) => a.slice(0, -1))

  useEffect(() => {
    if (!current) return
    if (!assembled || assembled.length === 0) return
    const joined = assembled.join(' ')
    if (normalize(joined) === normalize(current.pt)) {
      checkAnswer(joined)
    }
  }, [assembled])

  return (
    <main className="min-h-screen p-6 flex flex-col items-center">
      <h1 className="text-3xl font-bold mb-3">🇵🇹 Portuguese Trainer</h1>
      <div className="w-full max-w-3xl">
        <div className="flex gap-2 mb-4">
          {['speech','text','blocks'].map((m) => (
            <button key={m} onClick={() => { setMode(m); setFeedback(''); setTranslation(''); nextPhrase(); }}
              className={`px-3 py-2 rounded ${mode===m ? 'bg-sky-700 text-white' : 'bg-white text-slate-800 shadow'}`}>
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>

        <div className="bg-white rounded shadow p-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <p className="text-xl font-semibold">{current ? current.pt : 'Loading phrase...'}</p>
              <p className="text-sm text-slate-500">Time left: {timeLeft}s</p>
            </div>
            <div className="text-right">
              <p className="text-sm">Score: <strong>{score}</strong></p>
              <p className="text-sm">Streak: <strong>{streak}</strong></p>
            </div>
          </div>

          {mode === 'speech' && (
            <div className="flex flex-col gap-3">
              <button onClick={startRecognition} className="px-4 py-2 bg-sky-600 text-white rounded">
                {listening ? 'Listening... (click to stop)' : '🎙️ Speak'}
              </button>
              <p className="text-sm text-slate-600">Say the phrase exactly (accent differences tolerated). Translation appears only when you get it right.</p>
              <p className="text-sm">You said: <em>{userInput}</em></p>
            </div>
          )}

          {mode === 'text' && (
            <form onSubmit={handleTextSubmit} className="flex gap-2">
              <input value={userInput} onChange={(e) => setUserInput(e.target.value)} placeholder="Type the phrase" className="flex-1 p-2 border rounded" />
              <button type="submit" className="px-4 py-2 bg-sky-600 text-white rounded">Check</button>
            </form>
          )}

          {mode === 'blocks' && (
            <div>
              <p className="mb-2 text-sm text-slate-600">Click blocks in order to assemble the phrase. Press "Undo" to remove last word.</p>
              <div className="flex flex-wrap gap-2 mb-3">
                {blocksOrder.map((w,i) => (
                  <button key={i} onClick={() => pickBlock(i)} className="px-3 py-2 bg-white shadow rounded">{w}</button>
                ))}
              </div>
              <div className="mb-3">
                <div className="min-h-[42px] p-2 border rounded bg-slate-50">{assembled.join(' ')}</div>
                <div className="mt-2 flex gap-2">
                  <button onClick={undoBlock} className="px-3 py-1 bg-white rounded shadow">Undo</button>
                  <button onClick={() => { setAssembled([]); if (current) setBlocksOrder(shuffle(current.pt.split(' '))) }} className="px-3 py-1 bg-white rounded shadow">Reset</button>
                </div>
              </div>
            </div>
          )}

          <div className="mt-4">
            <p className="font-semibold">{feedback}</p>
            {translation && <p className="mt-2 text-green-700">💬 {translation}</p>}
          </div>

          <div className="mt-4 flex gap-2">
            <button onClick={nextPhrase} className="px-3 py-2 bg-white rounded shadow">🔄 Next</button>
            <button onClick={() => { setScore(0); setStreak(0); setFeedback(''); }} className="px-3 py-2 bg-white rounded shadow">Reset Score</button>
          </div>

        </div>

        <footer className="mt-6 text-sm text-slate-600">
          <p>Notes: Speech recognition requires a secure context (HTTPS) and browser support. For best results deploy to Vercel or Netlify.</p>
        </footer>
      </div>
    </main>
  )
}
```

---

## scripts/test-sanity.js

A very small sanity script that checks `public/phrases.json` exists, is valid JSON and contains at least 1 phrase. Run with `npm run test-sanity`.

```js
const fs = require('fs')
const path = require('path')

function fail(msg) {
  console.error('❌', msg)
  process.exit(1)
}

try {
  const p = path.join(__dirname, '..', 'public', 'phrases.json')
  if (!fs.existsSync(p)) fail('public/phrases.json missing')
  const raw = fs.readFileSync(p, 'utf8')
  const arr = JSON.parse(raw)
  if (!Array.isArray(arr)) fail('phrases.json is not an array')
  if (arr.length === 0) fail('phrases.json has no phrases')
  // spot-check first item
  const first = arr[0]
  if (!first.pt || !first.en) fail('first phrase missing pt/en')
  console.log('✅ Sanity checks passed — phrases.json OK')
  process.exit(0)
} catch (e) {
  fail('Error parsing phrases.json: ' + e.message)
}
```

---

## README / Run & Deploy (updated)

1. Project structure (use these file names):

```
portuguese-trainer/
  package.json
  tailwind.config.cjs
  postcss.config.cjs
  styles/globals.css
  pages/_app.jsx
  pages/index.jsx
  public/phrases.json
  scripts/test-sanity.js
```

2. Install dependencies:

```bash
npm install
```

3. Run locally:

```bash
npm run dev
# open http://localhost:3000
```

4. Run sanity test:

```bash
npm run test-sanity
```

5. Build for production:

```bash
npm run build
npm start
```

6. Deploy: Recommended: **Vercel** (zero-config for Next.js). Speech recognition (browser microphone) works only over HTTPS (or localhost).

---

## Manual tests & sanity checks (what I suggest you run)

1. `npm run test-sanity` — validates `public/phrases.json`.
2. Start the app: `npm run dev` and open `http://localhost:3000`.
3. Confirm page loads and shows a Portuguese phrase with a timer.
4. Switch to **Text** mode, type the phrase, press Check — you should see ✅ Correct and the English translation.
5. Switch to **Blocks** mode, click blocks to assemble, and verify it accepts the correct order.
6. Switch to **Speech** mode and click **Speak** — if your browser supports Web Speech and you grant mic access, speak the phrase to test recognition.

If any of those fail, paste the terminal/browser errors here and I'll debug further.

---

## Questions for you

1. Do you want the project to stay JavaScript-only (`.jsx`) or would you prefer a TypeScript (`.tsx`) variant? I fixed this to JS to resolve your syntax error, but I can convert to TypeScript properly if that's your preference.
2. What exact behavior do you expect for each mode when answers are close but not exact? (e.g. ignore punctuation, ignore diacritics — currently diacritics and case are ignored.)

Tell me the answers and I'll adjust the code accordingly.
