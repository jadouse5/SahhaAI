#!/usr/bin/env python3
"""SahhaAI — prepare the VQA-RAD medical dataset for MLX-VLM LoRA training.

Downloads flaviagiammarino/vqa-rad (315 radiology images, ~2.2k clinician Q&A,
CC0) and converts it to the {images, messages} format MLX-VLM expects, then
either pushes it to your HF Hub (recommended — MLX-VLM loads by dataset id) or
saves it to disk.

    # one-time: huggingface-cli login
    python prep_vqarad.py --repo <your-hf-username>/vqa-rad-mlx
    # or local only:
    python prep_vqarad.py --save-disk ./vqa-rad-mlx

Author: Jad Tounsi El Azzouzi · Apache-2.0
"""
import argparse


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=None, help="HF Hub dataset id to push to (e.g. user/vqa-rad-mlx)")
    ap.add_argument("--save-disk", default=None, help="local dir to save_to_disk instead")
    ap.add_argument("--max-size", type=int, default=512, help="resize longest side (memory!)")
    ap.add_argument("--private", action="store_true")
    args = ap.parse_args()
    if not args.repo and not args.save_disk:
        ap.error("give --repo or --save-disk")

    from datasets import load_dataset, Features, Sequence, Image, Value
    from PIL import Image as PILImage

    print("[SahhaAI] downloading flaviagiammarino/vqa-rad …")
    raw = load_dataset("flaviagiammarino/vqa-rad")

    def shrink(img: "PILImage.Image"):
        img = img.convert("RGB")
        if max(img.size) > args.max_size:
            img.thumbnail((args.max_size, args.max_size))
        return img

    def conv(ex):
        return {
            "images": [shrink(ex["image"])],
            "messages": [
                {"role": "user", "content": f"<image>{ex['question']}"},
                {"role": "assistant", "content": ex["answer"]},
            ],
        }

    feats = Features({
        "images": Sequence(Image()),
        "messages": [{"role": Value("string"), "content": Value("string")}],
    })

    out = {}
    for split in raw:
        out[split] = raw[split].map(conv, remove_columns=raw[split].column_names, features=feats)
        print(f"[SahhaAI] {split}: {len(out[split])} examples")

    from datasets import DatasetDict
    dd = DatasetDict(out)

    if args.repo:
        print(f"[SahhaAI] pushing → https://huggingface.co/datasets/{args.repo}")
        dd.push_to_hub(args.repo, private=args.private)
        print("Done. Train with:  --dataset", args.repo)
    else:
        dd.save_to_disk(args.save_disk)
        print(f"[SahhaAI] saved → {args.save_disk}")
        print("Train with:  --dataset", args.save_disk, " (if your mlx-vlm build supports load_from_disk; else use --repo)")


if __name__ == "__main__":
    main()
