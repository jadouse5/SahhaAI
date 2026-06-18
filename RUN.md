# SahhaAI — Run Everything (command sheet)

Author: **Jad Tounsi El Azzouzi**. All commands assume you're in the repo root:
```bash
cd /Users/tounsi/Downloads/SahhaAI
```

---

## 1. Web app (offline VLM + segmentation, WebGPU)

```bash
pnpm install          # or: npm install
pnpm dev              # → http://localhost:3000   (NOT 3001)
```
Open **http://localhost:3000**, hard-refresh (Cmd+Shift+R). Upload a photo or use the **🎥 Live** camera → **Analyze** / **Segment**. First Analyze downloads SmolVLM-256M (~250 MB) once, then works offline.

Build / deploy:
```bash
pnpm build && pnpm start          # local production
vercel --prod                     # deploy (HTTPS, needed for camera/WebGPU)
npm run qr -- https://<your>.vercel.app   # QR for clinics
```

---

## 2. Fine-tune on medicine, LOCALLY on your Mac (the path that works)

> MLX-VLM training crashes on this stack (custom-kernel / version issues), so we
> train with **PyTorch + PEFT on MPS**. Model = SmolVLM-256M (your browser model).
> Dataset = VQA-RAD (radiology VQA, CC0, auto-downloaded).

One-time deps:
```bash
python3 -m pip install --user -U torch transformers datasets peft accelerate pillow huggingface_hub
```

**Measured on M3 Max (36 GB):** ~2 s/step, ~16 min/epoch → **3 epochs ≈ 45–50 min.**
(Key: image-splitting is disabled in the script — with it on, MPS was ~10 min/step. Don't re-enable it.)

```bash
cd finetune

# (a) SMOKE TEST — validate + measure speed (~5-50 steps)
python3 train_smolvlm_lora.py --hf-dataset flaviagiammarino/vqa-rad --max-steps 50

# (b) FULL RUN — 3 epochs → saves LoRA adapter to ./doctoria-rally-ai-lora
python3 train_smolvlm_lora.py --hf-dataset flaviagiammarino/vqa-rad \
  --epochs 3 --out ./doctoria-rally-ai-lora
```
Knobs: `--batch-size 1` (keep low, 36 GB), `--max-image 384` (smaller = faster/less memory), `--lr 1e-4`.

> A full run was kicked off in this session → output dir `finetune/doctoria-rally-ai-lora`.
> Check it: `tail -f` the training log, or just re-run (b) if it didn't finish.

Use your own wound data instead of VQA-RAD:
```bash
python3 train_smolvlm_lora.py --data ../data/wound_vqa.jsonl --image-root ../data --epochs 3 --out ./doctoria-rally-ai-lora
```

---

## 3. Publish to HuggingFace as `doctoria-rally-ai`

```bash
huggingface-cli login            # one time, paste a write token
cd finetune
python3 push_hf.py --base HuggingFaceTB/SmolVLM-256M-Instruct \
  --adapter ./doctoria-rally-ai-lora --user <your-hf-username>
# → https://huggingface.co/<your-hf-username>/doctoria-rally-ai
```

Then point the web app at it: edit `app/lib/inference.ts` →
```ts
const VLM_ID = "<your-hf-username>/doctoria-rally-ai";
```
(Browser needs ONNX weights — see `docs/FINETUNING.md` §3 for the ONNX export; until then the fine-tune runs via the PyTorch/local path.)

---

## 4. Local MLX inference demo (Apple Silicon, inference only — not training)

```bash
cd mlx
python3 -m pip install -r requirements.txt
python3 run_wound_vlm.py --image ../data/sample_wound.jpg --lang darija
```

---

## 5. Pitch deck
```bash
open deck/index.html
```

---

## File map
- `app/` — Next.js web app (WebGPU, PWA, 4 languages)
- `finetune/train_smolvlm_lora.py` — **training (PyTorch/MPS)** ✅
- `finetune/push_hf.py` — publish to HF as doctoria-rally-ai ✅
- `finetune/train_mac_mlx.sh`, `benchmark.py`, `upload_hf.py` — MLX path (blocked by mlx-vlm bug; kept for reference)
- `mlx/` — local inference scripts
- `deck/` — pitch deck · `docs/` — business model, deployment, safety, fine-tuning
