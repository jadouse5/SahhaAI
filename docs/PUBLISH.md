# Publishing SahhaAI to GitHub + QR for the community

## 1) Create the repo

```bash
cd SahhaAI
git add -A
git commit -m "SahhaAI v1 — offline wound-care AI for disconnected zones"
gh repo create SahhaAI --public --source=. --description "Offline, private, open-source wound-care AI for Morocco's disconnected clinics. By Jad Tounsi El Azzouzi." --push
```

(or create it on github.com and `git remote add origin … && git push -u origin main`)

## 2) Deploy to Vercel → get the public link

```bash
vercel --prod        # e.g. https://sahha-ai.vercel.app
```

## 3) Make the QR code that points to it

```bash
npm run qr -- https://sahha-ai.vercel.app
```

Drop `public/qr.png` into the README and `deck/qr.png` is auto-used by the pitch slide.

## 4) Share with the Moroccan AI community
- Post the repo + QR in community channels (Morocco AI, university clubs, NGOs).
- Pin **SAFETY.md** — ask for clinician reviewers and Darija/Tamazight translators.
- Add topics on GitHub: `morocco` `healthcare` `offline-ai` `webgpu` `mlx` `vlm` `open-source`.

## The promise to repeat
> Scan → runs in your browser → unplug the internet → it still works. Your patients' photos never leave the device.

— *Jad Tounsi El Azzouzi*
