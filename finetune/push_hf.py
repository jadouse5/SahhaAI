#!/usr/bin/env python3
"""SahhaAI — merge the PyTorch/PEFT LoRA adapter and publish to HuggingFace.

Publishes the fine-tuned SmolVLM as  <your-username>/doctoria-rally-ai.

    huggingface-cli login            # one time
    python push_hf.py --base HuggingFaceTB/SmolVLM-256M-Instruct \
        --adapter ./doctoria-rally-ai-lora --user <your-hf-username>

Author: Jad Tounsi El Azzouzi · Apache-2.0
"""
import argparse, os, json

REPO_NAME = "doctoria-rally-ai"
CARD = """---
license: apache-2.0
library_name: transformers
pipeline_tag: image-text-to-text
tags: [medical, vqa, vision-language, healthcare, morocco, lora, smolvlm]
base_model: {base}
datasets: [flaviagiammarino/vqa-rad]
language: [en]
---

# doctoria-rally-ai 🩺

Fine-tuned medical Vision-Language Model for **SahhaAI** — offline, private
wound-care & medical VQA for disconnected clinics in Morocco.

- **Base:** `{base}` (SmolVLM)
- **Method:** LoRA fine-tune (PyTorch + PEFT, trained locally on Apple Silicon / MPS)
- **Data:** [VQA-RAD](https://huggingface.co/datasets/flaviagiammarino/vqa-rad) (radiology VQA, CC0)
- **Runs:** in-browser (WebGPU via transformers.js) and locally — data stays on device
{metrics}
## Use
```python
from transformers import AutoProcessor, AutoModelForImageTextToText
from PIL import Image
m = AutoModelForImageTextToText.from_pretrained("{user}/{repo}")
p = AutoProcessor.from_pretrained("{user}/{repo}")
msgs = [{{"role":"user","content":[{{"type":"image"}},{{"type":"text","text":"Assess this wound."}}]}}]
text = p.apply_chat_template(msgs, add_generation_prompt=True)
inp = p(text=text, images=[[Image.open("wound.jpg")]], return_tensors="pt")
print(p.batch_decode(m.generate(**inp, max_new_tokens=128), skip_special_tokens=True)[0])
```

⚠ **Decision support, not a diagnosis.** A trained health worker stays in the loop.

— Author: **Jad Tounsi El Azzouzi** · part of SahhaAI · Apache-2.0
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="HuggingFaceTB/SmolVLM-256M-Instruct")
    ap.add_argument("--adapter", required=True, help="LoRA adapter dir from training")
    ap.add_argument("--user", required=True, help="your HF username/org")
    ap.add_argument("--merged", default="./doctoria-rally-ai-merged")
    ap.add_argument("--bench-json", default=None, help="bench_after.json → embed metrics in the card")
    args = ap.parse_args()

    metrics = ""
    if args.bench_json and os.path.exists(args.bench_json):
        r = json.load(open(args.bench_json)).get("report", {})
        metrics = ("\n## Benchmark (VQA-RAD test)\n\n"
                   f"- Closed-ended accuracy: **{r.get('closed_accuracy')}**\n"
                   f"- Open-ended token-F1: **{r.get('open_token_f1')}**\n"
                   f"- Speed: **{r.get('tokens_per_sec')} tok/s** on Apple Silicon (MPS)\n"
                   "- See repo `finetune/BENCHMARK.md` for base-vs-fine-tuned analysis.\n")

    import torch
    from peft import PeftModel
    from transformers import AutoProcessor
    try:
        from transformers import AutoModelForImageTextToText as VLMClass
    except ImportError:
        from transformers import AutoModelForVision2Seq as VLMClass

    repo_id = f"{args.user}/{REPO_NAME}"
    print("[push] merging LoRA into base…")
    base = VLMClass.from_pretrained(args.base, torch_dtype=torch.float32)
    merged = PeftModel.from_pretrained(base, args.adapter).merge_and_unload()
    merged.save_pretrained(args.merged)
    AutoProcessor.from_pretrained(args.base).save_pretrained(args.merged)

    with open(os.path.join(args.merged, "README.md"), "w") as f:
        f.write(CARD.format(base=args.base, user=args.user, repo=REPO_NAME, metrics=metrics))

    from huggingface_hub import create_repo, HfApi
    create_repo(repo_id, repo_type="model", exist_ok=True)
    print(f"[push] uploading → https://huggingface.co/{repo_id}")
    HfApi().upload_folder(folder_path=args.merged, repo_id=repo_id, repo_type="model")
    print(f"[push] ✅ done → https://huggingface.co/{repo_id}")


if __name__ == "__main__":
    main()
