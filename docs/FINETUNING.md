# Fine-tuning SahhaAI's VLM on a medical / wound dataset

Yes — SmolVLM is small and **designed to be fine-tuned**. You don't retrain from scratch; you add a thin **LoRA adapter** (a few % of the weights) on top of the base model. Cheap, fast, runs on one GPU or your M3 Max.

```
base SmolVLM-256M  +  LoRA adapter (your wound data)  →  SahhaAI-wound VLM
                          ↓ merge + export
            ONNX (browser/WebGPU)   /   MLX 4-bit (local Mac)
```

## 1. Pick / build the dataset

The model learns from **(image, question, answer)** triples (VQA JSONL).

**Public medical VQA you can start from:**
| Dataset | Content | Note |
|---|---|---|
| VQA-RAD | Radiology Q&A | small, clean |
| SLAKE | Bilingual radiology VQA | EN + ZH |
| PMC-VQA | 227k from PubMed figures | large, noisy |
| PathVQA | Pathology | histology |
| ROCO | Radiology image–caption | for captioning |

⚠ Most are **radiology**, not wounds. For SahhaAI you want **wound/skin/trauma photos**. Build your own:
- Photograph wounds (consented) + label with type/severity/care.
- Convert wound-care PDFs/manuals into VQA — you already have a **VQA-extractor pattern** from your BuildwellAI work (`extract_vqa.py` turns inspection PDFs into VQA JSONL); reuse the same approach on first-aid / wound manuals. (Verify that script still exists before reusing.)
- Keep it **multilingual** (FR / AR / Darija / EN) to match the app.

**Format** (`data/wound_vqa.example.jsonl`):
```json
{"image": "imgs/w001.jpg", "question": "What type of wound is this and how severe?", "answer": "A superficial abrasion, minor. Clean with saline, cover with sterile gauze. Watch for infection."}
```

## 2A. Fine-tune (GPU / Colab — most reliable)

HuggingFace `transformers` + `peft` (LoRA) + `trl`. See [`../finetune/train_smolvlm_lora.py`](../finetune/train_smolvlm_lora.py).

```bash
cd finetune
pip install -r requirements.txt
python train_smolvlm_lora.py \
  --model HuggingFaceTB/SmolVLM-256M-Instruct \
  --data ../data/wound_vqa.jsonl \
  --out ./sahha-wound-lora --epochs 3
```
- Free Colab T4 is enough for 256M/500M with LoRA.
- QLoRA (4-bit) for bigger variants needs `bitsandbytes` (NVIDIA only).

## 2B. Fine-tune on your Mac (Apple Silicon, native) — the local path

⚠ **MLX-VLM's trainer does NOT support SmolVLM.** It supports Qwen2/3-VL, LLaVA,
Deepseek-VL, Mllama. So locally we train **Qwen2-VL-2B** (which is also the
local-inference engine in `mlx/`). SmolVLM (browser model) → use the Colab/MPS
path in 2A instead.

Dataset: **VQA-RAD** (315 radiology images, ~2.2k clinician Q&A, CC0).

```bash
pip install -U mlx-vlm datasets
huggingface-cli login                      # one time

# 1) prep the medical dataset → push to your hub
python prep_vqarad.py --repo <your-hf-username>/vqa-rad-mlx --max-size 512

# 2) train locally (script defaults to Qwen2-VL-2B, batch 1, 3 epochs)
./train_mac_mlx.sh <your-hf-username>/vqa-rad-mlx
```

### How long on an M3 Max (36 GB)?

| Run | Steps (~) | Est. time | Use |
|---|---|---|---|
| **Smoke test** `--iters 50` | 50 | **2–5 min** | validate setup + measure real s/step |
| **1 epoch** | ~1,790 | **~1–1.5 h** | a usable first adapter |
| **3 epochs (full)** | ~5,370 | **~3–4.5 h** | the proper run |

- One-time downloads first: model bf16 ~4.5 GB + dataset (~few hundred MB) ≈ 10–20 min.
- These assume **batch-size 1** and **images ≤512px**. Qwen2-VL uses dynamic
  resolution → bigger images = more vision tokens = slower & more memory.
- **36 GB is tight** (you've hit OOM here before): keep batch 1, images ≤512,
  close other apps. If it OOMs, drop `--max-size` to 384.
- **Always run the smoke test first** — multiply its measured s/step × total
  steps for *your* exact number. Estimates above are ballpark.

Faster options: `--iters 500` (~20–40 min) for a quick proof, or 1 epoch.

## 3. Export back into SahhaAI

**For the browser (WebGPU):** merge LoRA, convert to ONNX with 🤗 Optimum:
```bash
python finetune/merge_and_export_onnx.py --base HuggingFaceTB/SmolVLM-256M-Instruct \
  --adapter finetune/sahha-wound-lora --out ../public/models/sahha-wound-onnx
```
Then point `VLM_ID` in `app/lib/inference.ts` at your model (host the ONNX on HF Hub or serve from `/public/models`).

**For local MLX:** `mlx_vlm.fuse` the adapter, then `mlx_vlm.convert -q` to 4-bit, and pass it to `run_wound_vlm.py --model`.

## 4. Reality check ⚠
- 256M is tiny — fine-tuning **sharpens format/vocabulary**, it won't make it a radiologist. For real clinical lift, fine-tune **500M / Qwen2.5-VL-3B / MedGemma-4B** and run those via MLX locally.
- Medical data = **licensing + ethics + privacy**. Use consented/de-identified images. Keep training on-device or in a controlled environment.
- After fine-tuning, **re-run safety review** and update [`MODEL_CARD.md`](MODEL_CARD.md). Still decision-support, not a diagnosis.
- Evaluate on a held-out set + have a clinician rate outputs before any field use.

— *Jad Tounsi El Azzouzi*
