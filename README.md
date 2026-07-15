# Plate Check — post-gym meal tracker (installable PWA)

Snap your plate → Claude estimates calories + macros → logs it with time & location.
This is a standalone web app you host on Vercel and add to your phone's home screen.
Your Anthropic API key stays on the server and never touches the phone.

---

## What you need first
1. **Node.js** installed (v18+). Check: `node -v`
2. A free **GitHub** account.
3. A free **Vercel** account (sign in with GitHub).
4. An **Anthropic API key** — get one at https://console.anthropic.com/settings/keys
   (starts with `sk-ant-`). You'll need a payment method on file; this app uses
   Claude Sonnet, which is cheap per photo — roughly a fraction of a cent per meal scan.

---

## Run it on your computer first (optional but recommended)
```bash
npm install
cp .env.example .env.local        # then paste your real key into .env.local
npm run dev
```
Open the printed localhost URL. (Note: the /api function only runs when deployed or
via `vercel dev` — see below. Plain `npm run dev` serves the UI; use `vercel dev` to
test the AI call locally.)

To test the AI locally with the real function:
```bash
npm i -g vercel
vercel dev
```

---

## Deploy to Vercel (this is what puts it on the internet)
1. Put the project on GitHub:
   ```bash
   git init && git add . && git commit -m "Plate Check"
   ```
   Create a new empty repo on GitHub, then follow its "push an existing repo" lines.
2. Go to https://vercel.com → **Add New → Project** → import your GitHub repo.
   Vercel auto-detects Vite. Leave build settings as-is. Click **Deploy**.
3. **Add your key as a secret** (this is the important security step):
   Project → **Settings → Environment Variables** →
   - Name: `ANTHROPIC_API_KEY`
   - Value: your `sk-ant-...` key
   - Save, then **redeploy** (Deployments → ⋯ → Redeploy).
   The key lives only on Vercel's server. It is never sent to your phone.

You'll get a URL like `https://plate-check-xxxx.vercel.app`.

---

## Put it on your phone (no risky settings, ever)
Open your Vercel URL in your phone browser, then:
- **iPhone (Safari):** Share button → **Add to Home Screen**.
- **Android (Chrome):** menu (⋮) → **Install app** / **Add to Home Screen**.

It gets its own icon and opens fullscreen like a real app. You never enable
"unknown sources" or sideload anything — this is just a website you pinned.

First time you log a meal, the phone asks permission to use your location. Allow it
for the map pins, or deny it — meals still log either way.

---

## The security model, in one line
- API key → only on Vercel's server (env var), behind `/api/analyze`. Never in the app.
- Your meal data → stored locally on your phone (localStorage). Nothing leaves the device
  except the meal photo, which goes to Claude only at the moment you tap "Analyze".

---

## Where the code lives (for tinkering)
- `src/App.jsx` — the whole UI + logic.
- `src/store.js` — saves/loads meals on the phone.
- `api/analyze.js` — the server proxy that holds the key and calls Claude.
- `public/manifest.webmanifest` + `public/sw.js` — what makes it installable.

### The reusable pattern
`snap photo → /api/analyze → save with store → browse by day`.
Your digital-wardrobe app is the same four moves: swap the prompt in `api/analyze.js`
to ask for garment details instead of nutrition, and swap what `store` saves.
