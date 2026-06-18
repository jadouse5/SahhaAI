#!/usr/bin/env python3
"""SahhaAI — fuse the LoRA adapter, quantize to 4-bit, and publish to HuggingFace.

Publishes the fine-tuned medical VLM as  <your-username>/doctoria-rally-ai.

    huggingface-cli login            # one time
    python upload_hf.py \
        --base mlx-community/Qwen2-VL-2B-Instruct-bf16 \
        --adapter ./doctoria-rally-ai-adapter.safetensors \
        --user <your-hf-username> \
        --bench-json bench_after.json    # optional, embeds metrics in the card

Author: Jad Tounsi El Azzouzi · Apache-2.0
"""
import argparse, json, os, subprocess, sys

REPO_NAME = "doctoria-rally-ai"

CARD = """---
license: apache-2.0
library_name: mlx
tags: [medical, vqa, vision-language, mlx, healthcare, morocco, lora]
base_model: {base}
datasets: [flaviagiammarino/vqa-rad]
language: [en, fr, ar]
---

# doctoria-rally-ai 🩺

Fine-tuned medical Vision-Language Model for **SahhaAI** — offline, private
wound-care & medical VQA for disconnected clinics in Morocco.

- **Base:** `{base}`
- **Method:** LoRA fine-tune (MLX, Apple Silicon)
- **Data:** [VQA-RAD]({vqa}) (radiology VQA, CC0)
- **Runs:** locally via [mlx-vlm](https://github.com/Blaizzy/mlx-vlm) — no cloud, data stays on device

{metrics}

## Use
```python
from mlx_vlm import load, generate
from mlx_vlm.prompt_utils import apply_chat_template
from mlx_vlm.utils import load_config
model, processor = load("{user}/{repo}")
cfg = load_config("{user}/{repo}")
prompt = apply_chat_template(processor, cfg, "Assess this wound.", num_images=1)
print(generate(model, processor, prompt, image=["wound.jpg"], max_tokens=128).text)
```

⚠ **Decision support, not a diagnosis.** A trained health worker stays in the loop.

— Author: **Jad Tounsi El Azzouzi** · part of [SahhaAI](https://github.com/) · Apache-2.0
"""


def run(cmd):
    print("[upload] $", " ".join(cmd))
    if subprocess.call(cmd) != 0:
        sys.exit(f"failed: {' '.join(cmd)}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="mlx-community/Qwen2-VL-2B-Instruct-bf16")
    ap.add_argument("--adapter", required=True)
    ap.add_argument("--user", required=True, help="your HF username/org")
    ap.add_argument("--merged", default="./doctoria-rally-ai-merged")
    ap.add_argument("--quant", default="./doctoria-rally-ai-4bit")
    ap.add_argument("--bench-json", default=None)
    ap.add_argument("--no-quant", action="store_true", help="upload fused bf16 instead of 4-bit")
    args = ap.parse_args()

    repo_id = f"{args.user}/{REPO_NAME}"

    # 1) fuse LoRA → full weights
    run([sys.executable, "-m", "mlx_vlm.fuse", "--model", args.base,
         "--adapter-path", args.adapter, "--save-path", args.merged])

    # 2) optional 4-bit quantize (smaller download for clinics)
    final = args.merged
    if not args.no_quant:
        run([sys.executable, "-m", "mlx_vlm.convert", "--hf-path", args.merged,
             "-q", "--mlx-path", args.quant])
        final = args.quant

    # 3) model card with benchmark metrics
    metrics = ""
    if args.bench_json and os.path.exists(args.bench_json):
        r = json.load(open(args.bench_json)).get("report", {})
        metrics = ("## Benchmark (VQA-RAD test)\n\n"
                   f"- Closed-ended accuracy: **{r.get('closed_accuracy')}**\n"
                   f"- Open-ended token-F1: **{r.get('open_token_f1')}**\n"
                   f"- Speed: **{r.get('tokens_per_sec')} tok/s**, {r.get('avg_latency_sec')}s/question\n")
    with open(os.path.join(final, "README.md"), "w") as f:
        f.write(CARD.format(base=args.base, user=args.user, repo=REPO_NAME,
                            vqa="https://huggingface.co/datasets/flaviagiammarino/vqa-rad",
                            metrics=metrics))

    # 4) push
    from huggingface_hub import HfApi, create_repo
    create_repo(repo_id, repo_type="model", exist_ok=True)
    print(f"[upload] pushing {final} → https://huggingface.co/{repo_id}")
    HfApi().upload_folder(folder_path=final, repo_id=repo_id, repo_type="model")
    print(f"[upload] ✅ done → https://huggingface.co/{repo_id}")
    print(f"Point app/lib/inference.ts or run_wound_vlm.py at: {repo_id}")


if __name__ == "__main__":
    main()
