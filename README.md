# WRONG BUTTON

A retro Flash-style browser game developed by **PRAKALP STUDIOS**.
Six buttons. Thirty correct moves. One secret sequence. Pure trial and error.

## Local development

```bash
npm run dev       # http://localhost:4173
npm test          # checks the 30-step game logic
```

`generate_icons.ps1` rebuilds icons from `icons/icon-source.png`.
Run `powershell -ExecutionPolicy Bypass -File generate_icons.ps1` if you replace that source image.

## Controls & Features

- **Fullscreen**: Toggle fullscreen mode with the dedicated FULLSCREEN button in the titlebar.
- **Mute**: Toggle 8-bit sound effects.
- **Orientation Guard**: Mobile browsers are prompted to rotate into landscape mode for optimal gameplay.

## Deploying to Vercel

Deploy the folder directly as a static website:

1. Vercel Dashboard → **Add New… → Project** → select the `THE WRONG BUTTON` folder.
2. Framework Preset: **Other**.
3. Build Command: leave empty.
4. Output Directory: leave the default (the project root).
5. Deploy.

Alternatively, from inside this folder:

```bash
npx vercel --prod
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Game markup, viewport settings, and icons |
| `style.css` | All styling (single source of truth) |
| `game.js` | Game engine, sound synthesis, and fullscreen handling |
| `test_logic.js` | Unit test for sequence rules |
| `local-dev-server.js` | Lightweight static local server |
| `vercel.json` | Deployment headers |
| `.vercelignore` | Keeps dev-only files out of the deployment |
| `icons/` | Game icons and favicon assets |
