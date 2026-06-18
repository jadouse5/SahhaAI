# SahhaAI — Hackathon Deliverables

**Author: Jad Tounsi El Azzouzi** · Apache-2.0 · 🇲🇦 for the Moroccan AI community

| # | Deliverable | Where | Status |
|---|---|---|---|
| 1 | Offline web app (WebGPU, PWA, 4 languages) | `app/` | ✅ |
| 2 | In-browser VLM + segmentation (real WebGPU) | `app/lib/inference.ts` | ✅ |
| 3 | Local MLX engine — wound VLM | `mlx/run_wound_vlm.py` | ✅ |
| 4 | Local segmentation — LiteMedSAM/MobileSAM | `mlx/run_segmentation.py` | ✅ |
| 5 | Clinical knowledge base + Moroccan materials + Darija | `app/lib/knowledge.ts`, `data/` | ✅ |
| 6 | Pitch deck (Reveal.js) | `deck/index.html` | ✅ |
| 7 | Business model (free / open-source) | `docs/BUSINESS_MODEL.md` | ✅ |
| 8 | Deployment + offline guide (Vercel + PWA) | `docs/DEPLOYMENT.md` | ✅ |
| 9 | QR-code generator | `scripts/make-qr.mjs` | ✅ |
| 10 | GitHub publish guide | `docs/PUBLISH.md` | ✅ |
| 11 | Safety & responsible-use | `docs/SAFETY.md` | ✅ |
| 12 | Model card | `docs/MODEL_CARD.md` | ✅ |

## Run order for the demo
1. `npm install && npm run dev` → analyze + segment a wound in the browser (WebGPU).
2. Turn off Wi-Fi → show it still works (offline/PWA).
3. `cd mlx && python run_wound_vlm.py --image ../data/sample_wound.jpg --lang darija` → local MLX engine on the M3 Max.
4. Open `deck/index.html` → pitch.
5. `npm run qr -- <vercel-url>` → audience scans and runs it themselves.

## Still to do (before field use)
- [ ] Add app icons (`public/icon-192.png`, `icon-512.png`).
- [ ] Add a real `data/sample_wound.jpg` (consented/illustrative).
- [ ] Licensed-clinician review of protocols per region.
- [ ] More Darija + Tamazight translations.

— *Jad Tounsi El Azzouzi*
