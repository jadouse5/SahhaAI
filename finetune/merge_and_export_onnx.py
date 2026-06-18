#!/usr/bin/env python3
"""SahhaAI — merge a LoRA adapter into SmolVLM and export to ONNX for WebGPU.

After export, host the folder on HF Hub (or serve from app/public/models) and
set VLM_ID in app/lib/inference.ts to your model id/path.

    python merge_and_export_onnx.py \
        --base HuggingFaceTB/SmolVLM-256M-Instruct \
        --adapter ./sahha-wound-lora \
        --out ../public/models/sahha-wound-onnx

Author: Jad Tounsi El Azzouzi · Apache-2.0
"""
import argparse, subprocess, sys, tempfile


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--adapter", required=True)
    ap.add_argument("--out", required=True)
    args = ap.parse_args()

    import torch
    from peft import PeftModel
    from transformers import AutoProcessor, AutoModelForVision2Seq

    print("[SahhaAI] merging LoRA adapter into base weights…")
    model = AutoModelForVision2Seq.from_pretrained(args.base, torch_dtype=torch.float32)
    model = PeftModel.from_pretrained(model, args.adapter)
    model = model.merge_and_unload()

    merged = tempfile.mkdtemp(prefix="sahha-merged-")
    model.save_pretrained(merged)
    AutoProcessor.from_pretrained(args.base).save_pretrained(merged)
    print(f"[SahhaAI] merged model → {merged}")

    print("[SahhaAI] exporting to ONNX with 🤗 Optimum (this is the WebGPU format)…")
    cmd = [sys.executable, "-m", "optimum.exporters.onnx", "--model", merged,
           "--task", "image-text-to-text", args.out]
    rc = subprocess.call(cmd)
    if rc != 0:
        sys.exit("ONNX export failed. Ensure `optimum[onnxruntime]` is installed and the task is supported for this model version.")
    print(f"[SahhaAI] ONNX saved → {args.out}")
    print("Set VLM_ID in app/lib/inference.ts to this model (HF Hub id or /models path).")


if __name__ == "__main__":
    main()
