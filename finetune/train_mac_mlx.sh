#!/usr/bin/env bash
# SahhaAI — LoRA fine-tune a medical VLM LOCALLY on Apple Silicon (M-series).
# Trains SmolVLM on VQA-RAD.
#
# Why SmolVLM and not Qwen2-VL: Qwen2-VL/2.5-VL use a custom Metal 3D-mRoPE
# kernel that has NO backward (vjp) in mlx — training crashes with
# "[Primitive::vjp] Not implemented for CustomKernel". SmolVLM (= Idefics3,
# standard Llama RoPE) trains cleanly AND is the model the web app already runs.
#
# mlx-vlm auto-converts datasets with question/answer/image columns, and VQA-RAD
# has exactly those — point straight at the HF id (no login, no pre-processing).
# --image-resize-shape keeps memory in check (36GB).
#
# Author: Jad Tounsi El Azzouzi · Apache-2.0
set -e

MODEL="${MODEL:-mlx-community/SmolVLM-256M-Instruct-bf16}"
DATASET="${DATASET:-flaviagiammarino/vqa-rad}"
OUT="${OUT:-./doctoria-rally-ai-adapter.safetensors}"
RESIZE="${RESIZE:-384 384}"

# --- SMOKE TEST FIRST (downloads model once, then ~30 steps) ---
#   ./train_mac_mlx.sh smoke
if [ "$1" = "smoke" ]; then
  python3 -m mlx_vlm.lora --model-path "$MODEL" --dataset "$DATASET" --split train \
    --batch-size 1 --iters 30 --image-resize-shape $RESIZE \
    --steps-per-eval 1000 --steps-per-save 1000 \
    --output-path ./smoke-adapter.safetensors
  exit 0
fi

# --- FULL RUN (3 epochs) ---
python3 -m mlx_vlm.lora \
  --model-path "$MODEL" \
  --dataset "$DATASET" --split train \
  --batch-size 1 \
  --epochs 3 \
  --learning-rate 2e-5 \
  --lora-rank 8 \
  --image-resize-shape $RESIZE \
  --steps-per-report 10 \
  --steps-per-save 200 \
  --output-path "$OUT"

echo "[SahhaAI] adapter → $OUT"
echo "Benchmark + publish:"
echo "  python3 benchmark.py --model $MODEL --n 100 --out bench_before.json   # baseline"
echo "  python3 upload_hf.py --base $MODEL --adapter $OUT --user <hf-username> --bench-json bench_after.json"
