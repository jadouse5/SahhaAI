#!/usr/bin/env python3
"""SahhaAI — benchmark SmolVLM (base or fine-tuned) on VQA-RAD test split.

PyTorch/MPS path. Measures speed (latency, tokens/sec) + quality
(closed yes/no accuracy, open-ended token-F1). Pass --adapter to evaluate the
fine-tuned model; omit it for the baseline.

    python benchmark_torch.py --n 60                              # baseline
    python benchmark_torch.py --n 60 --adapter ./doctoria-rally-ai-lora   # fine-tuned

Author: Jad Tounsi El Azzouzi · Apache-2.0
"""
import argparse, os, re, time, json
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")


def norm(s):
    return re.sub(r"[^a-z0-9 ]", " ", s.lower()).split()


def token_f1(pred, gold):
    p, g = norm(pred), norm(gold)
    if not p or not g:
        return 0.0
    overlap = sum(min(p.count(w), g.count(w)) for w in set(p))
    if not overlap:
        return 0.0
    prec, rec = overlap / len(p), overlap / len(g)
    return 2 * prec * rec / (prec + rec)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="HuggingFaceTB/SmolVLM-256M-Instruct")
    ap.add_argument("--adapter", default=None, help="LoRA dir → evaluate fine-tuned")
    ap.add_argument("--n", type=int, default=60)
    ap.add_argument("--max-new", type=int, default=48)
    ap.add_argument("--max-image", type=int, default=384)
    ap.add_argument("--out", default=None)
    args = ap.parse_args()

    import torch
    from datasets import load_dataset
    from transformers import AutoProcessor
    try:
        from transformers import AutoModelForImageTextToText as VLMClass
    except ImportError:
        from transformers import AutoModelForVision2Seq as VLMClass

    device = "mps" if torch.backends.mps.is_available() else "cpu"
    tag = "fine-tuned" if args.adapter else "base"
    print(f"[bench:{tag}] device={device}")

    processor = AutoProcessor.from_pretrained(args.model)
    if hasattr(processor, "image_processor"):
        try:
            processor.image_processor.do_image_splitting = False
        except Exception:
            pass

    t0 = time.time()
    model = VLMClass.from_pretrained(args.model, torch_dtype=torch.float32)
    if args.adapter:
        from peft import PeftModel
        model = PeftModel.from_pretrained(model, args.adapter).merge_and_unload()
    model.to(device).eval()
    load_s = time.time() - t0

    test = load_dataset("flaviagiammarino/vqa-rad", split="test").select(range(args.n))

    closed_tot = closed_ok = 0
    f1_sum = 0.0
    gen_time = 0.0
    tok_total = 0
    rows = []

    for i, ex in enumerate(test):
        img = ex["image"].convert("RGB")
        if max(img.size) > args.max_image:
            img.thumbnail((args.max_image, args.max_image))
        msgs = [{"role": "user", "content": [{"type": "image"}, {"type": "text", "text": ex["question"]}]}]
        text = processor.apply_chat_template(msgs, add_generation_prompt=True)
        inputs = processor(text=text, images=[[img]], return_tensors="pt", do_image_splitting=False).to(device)
        t = time.time()
        with torch.no_grad():
            out = model.generate(**inputs, max_new_tokens=args.max_new, do_sample=False)
        gen_time += time.time() - t
        new = out[0][inputs["input_ids"].shape[1]:]
        tok_total += int((new != processor.tokenizer.pad_token_id).sum())
        pred = processor.decode(new, skip_special_tokens=True).strip()
        gold = str(ex["answer"]).strip()

        if gold.lower() in ("yes", "no"):
            closed_tot += 1
            closed_ok += int(pred.lower().startswith(gold.lower()))
        else:
            f1_sum += token_f1(pred, gold)
        rows.append({"q": ex["question"], "gold": gold, "pred": pred})
        if (i + 1) % 10 == 0:
            print(f"[bench:{tag}] {i+1}/{args.n}")

    open_n = args.n - closed_tot
    report = {
        "model": args.model, "variant": tag, "adapter": args.adapter, "n": args.n,
        "load_seconds": round(load_s, 1),
        "tokens_per_sec": round(tok_total / gen_time, 1) if gen_time else 0,
        "avg_latency_sec": round(gen_time / args.n, 2),
        "closed_accuracy": round(closed_ok / closed_tot, 3) if closed_tot else None,
        "open_token_f1": round(f1_sum / open_n, 3) if open_n else None,
        "closed_n": closed_tot, "open_n": open_n,
    }
    print("\n" + "=" * 56)
    print(json.dumps(report, indent=2))
    print("=" * 56)
    out_path = args.out or f"bench_{tag}.json"
    with open(out_path, "w") as f:
        json.dump({"report": report, "samples": rows[:15]}, f, indent=2)
    print(f"[bench:{tag}] wrote {out_path}")


if __name__ == "__main__":
    main()
