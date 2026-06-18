# Deployment & Offline Guide — SahhaAI

## A) Run the web app locally (dev)

```bash
npm install
npm run dev      # http://localhost:3000
```

First analysis downloads the models (cached after). Then you can **turn off the network** and it keeps working.

## B) Host on Vercel (the QR target)

```bash
npm i -g vercel
vercel            # follow prompts → get https://sahha-ai.vercel.app
vercel --prod
```

Notes:
- `next.config.mjs` sets `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` headers — **required** for WebGPU + SharedArrayBuffer. Vercel respects them.
- Everything is static + client-side; no server secrets, no database, no patient data ever hits the server.

## C) The QR-code flow (clinics)

```bash
npm run qr -- https://sahha-ai.vercel.app   # writes deck/qr.png + public/qr.png
```

1. Nurse scans QR → app opens in browser.
2. App loads once **online**, caches models + shell (PWA service worker).
3. "Add to Home Screen" → installs as an app.
4. **From now on it runs fully offline** — desert, power-cut, no-SIM clinic.

## D) "Run it locally from the link"

Because it's a PWA, the hosted link **becomes** a local app: after the first visit, all inference is on-device and no network is needed. To self-host the exact bundle offline:

```bash
npm run build && npm start     # serve the built app on a clinic laptop / LAN
```

## E) Local MLX engine (live demo on Mac)

See [`../mlx/README.md`](../mlx/README.md). Faster + bigger model for the on-stage demo.

## Offline checklist ✅
- [ ] Load app once with internet (models cache)
- [ ] "Add to Home Screen"
- [ ] Airplane mode ON
- [ ] Analyze + segment a wound photo → still works

— *Jad Tounsi El Azzouzi*
