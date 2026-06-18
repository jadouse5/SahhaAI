#!/usr/bin/env python3
"""SahhaAI — LoRA fine-tuning of SmolVLM on medical VQA, locally on your Mac.

Uses PyTorch + HuggingFace + PEFT on Apple's MPS backend. This path is chosen
over MLX because the current mlx-vlm/mlx-lm stack can't backprop these models
(custom-kernel / version issues). PyTorch autograd just works.

Trains SmolVLM-256M (the model the web app runs) on VQA-RAD by default.

    # smoke test (times it, ~50 steps)
    python train_smolvlm_lora.py --hf-dataset flaviagiammarino/vqa-rad --max-steps 50
    # full run
    python train_smolvlm_lora.py --hf-dataset flaviagiammarino/vqa-rad --epochs 3 --out ./doctoria-rally-ai-lora

Also accepts a local JSONL: --data ../data/wound_vqa.jsonl (image/question/answer).

Author: Jad Tounsi El Azzouzi · Apache-2.0
"""
import argparse, os
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")  # MPS op gaps → CPU fallback
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
from PIL import Image


def main():
    ap = argparse.ArgumentParser(description="SahhaAI SmolVLM LoRA fine-tune (MPS)")
    ap.add_argument("--model", default="HuggingFaceTB/SmolVLM-256M-Instruct")
    ap.add_argument("--hf-dataset", default=None, help="HF dataset id with image/question/answer cols (e.g. flaviagiammarino/vqa-rad)")
    ap.add_argument("--data", default=None, help="local JSONL instead (image/question/answer)")
    ap.add_argument("--image-root", default=".", help="dir for relative image paths (JSONL mode)")
    ap.add_argument("--split", default="train")
    ap.add_argument("--out", default="./doctoria-rally-ai-lora")
    ap.add_argument("--epochs", type=int, default=3)
    ap.add_argument("--max-steps", type=int, default=-1, help="cap steps (smoke test)")
    ap.add_argument("--batch-size", type=int, default=1)
    ap.add_argument("--lr", type=float, default=1e-4)
    ap.add_argument("--lora-r", type=int, default=16)
    ap.add_argument("--max-image", type=int, default=384, help="resize longest side (memory)")
    args = ap.parse_args()
    if not args.hf_dataset and not args.data:
        ap.error("give --hf-dataset or --data")

    import torch
    from datasets import load_dataset
    from peft import LoraConfig, get_peft_model
    from transformers import AutoProcessor, TrainingArguments, Trainer
    try:  # transformers >=5 renamed the VLM auto-class
        from transformers import AutoModelForImageTextToText as VLMClass
    except ImportError:
        from transformers import AutoModelForVision2Seq as VLMClass

    device = "mps" if torch.backends.mps.is_available() else "cpu"
    print(f"[SahhaAI] training device: {device}")

    processor = AutoProcessor.from_pretrained(args.model)
    # CRITICAL for speed on MPS: SmolVLM image-splitting explodes the token count
    # (many sub-images) → CPU fallback → ~10 min/step. Off = ~10-20x fewer tokens.
    if hasattr(processor, "image_processor"):
        try:
            processor.image_processor.do_image_splitting = False
        except Exception:
            pass
    model = VLMClass.from_pretrained(args.model, torch_dtype=torch.float32)
    model.to(device)

    lora = LoraConfig(
        r=args.lora_r, lora_alpha=args.lora_r * 2, lora_dropout=0.05, bias="none",
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        task_type="CAUSAL_LM",
    )
    model = get_peft_model(model, lora)
    model.print_trainable_parameters()

    if args.hf_dataset:
        ds = load_dataset(args.hf_dataset, split=args.split)
    else:
        ds = load_dataset("json", data_files=args.data, split="train")

    def load_img(ex):
        im = ex["image"]
        if isinstance(im, str):
            im = Image.open(os.path.join(args.image_root, im))
        im = im.convert("RGB")
        if max(im.size) > args.max_image:
            im.thumbnail((args.max_image, args.max_image))
        return im

    def collate(batch):
        texts, images = [], []
        for ex in batch:
            img = load_img(ex)
            messages = [
                {"role": "user", "content": [{"type": "image"}, {"type": "text", "text": ex["question"]}]},
                {"role": "assistant", "content": [{"type": "text", "text": str(ex["answer"])}]},
            ]
            texts.append(processor.apply_chat_template(messages, add_generation_prompt=False).strip())
            images.append([img])
        inputs = processor(text=texts, images=images, return_tensors="pt", padding=True,
                           do_image_splitting=False)
        labels = inputs["input_ids"].clone()
        labels[labels == processor.tokenizer.pad_token_id] = -100
        # don't train on image placeholder tokens
        iid = getattr(model.config, "image_token_id", None)
        if iid is not None:
            labels[labels == iid] = -100
        inputs["labels"] = labels
        return inputs

    targs = TrainingArguments(
        output_dir=args.out, num_train_epochs=args.epochs, max_steps=args.max_steps,
        per_device_train_batch_size=args.batch_size, gradient_accumulation_steps=4,
        learning_rate=args.lr, warmup_ratio=0.05, logging_steps=5,
        save_strategy="no" if args.max_steps > 0 else "epoch",
        bf16=False, fp16=False, remove_unused_columns=False, report_to="none",
        dataloader_num_workers=0,
    )
    trainer = Trainer(model=model, args=targs, data_collator=collate, train_dataset=ds)
    trainer.train()

    if args.max_steps <= 0:
        model.save_pretrained(args.out)
        processor.save_pretrained(args.out)
        print(f"[SahhaAI] LoRA adapter saved → {args.out}")
        print("Benchmark + publish: see docs/FINETUNING.md")


if __name__ == "__main__":
    main()
