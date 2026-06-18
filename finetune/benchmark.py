#!/usr/bin/env python3
"""SahhaAI — benchmark a (base or fine-tuned) medical VLM on VQA-RAD.

Measures BOTH:
  • speed   — load time, tokens/sec, avg latency per question (Apple Silicon)
  • quality — closed-ended (yes/no) accuracy + open-ended token-F1 on the test split

Run it before and after fine-tuning to prove the lift:

    # baseline
    python benchmark.py --model mlx-community/Qwen2-VL-2B-Instruct-bf16 --n 100
    # fine-tuned (fused) model
    python benchmark.py --model ./doctoria-rally-ai-merged --n 100

Author: Jad Tounsi El Azzouzi · Apache-2.0
"""
import argparse, time, re, json


def norm(s: str):
    return re.sub(r"[^a-z0-9 ]", " ", s.lower()).split()


def token_f1(pred: str, gold: str):
    p, g = norm(pred), norm(gold)
    if not p or not g:
        return 0.0
    common = {}
    for w in p:
        common[w] = min(p.count(w), g.count(w))
    overlap = sum(common.values())
    if overlap == 0:
        return 0.0
    prec, rec = overlap / len(p), overlap / len(g)
    return 2 * prec * rec / (prec + rec)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True, help="model path/id (base or fused fine-tune)")
    ap.add_argument("--n", type=int, default=100, help="how many test questions")
    ap.add_argument("--max-tokens", type=int, default=64)
    ap.add_argument("--out", default=None, help="write JSON report here")
    args = ap.parse_args()

    from datasets import load_dataset
    from mlx_vlm import load, generate
    from mlx_vlm.prompt_utils import apply_chat_template
    from mlx_vlm.utils import load_config

    print(f"[bench] loading {args.model} …")
    t0 = time.time()
    model, processor = load(args.model)
    config = load_config(args.model)
    load_s = time.time() - t0
    print(f"[bench] model loaded in {load_s:.1f}s")

    test = load_dataset("flaviagiammarino/vqa-rad", split="test").select(range(args.n))

    closed_tot = closed_ok = 0
    f1_sum = 0.0
    tok_total = 0
    gen_time = 0.0
    rows = []

    for i, ex in enumerate(test):
        q, gold = ex["question"], ex["answer"].strip()
        prompt = apply_chat_template(processor, config, q, num_images=1)
        t = time.time()
        out = generate(model, processor, prompt, image=[ex["image"]],
                       max_tokens=args.max_tokens, temperature=0.0, verbose=False)
        dt = time.time() - t
        pred = (out.text if hasattr(out, "text") else str(out)).strip()
        ntok = getattr(out, "generation_tokens", len(norm(pred)))
        gen_time += dt
        tok_total += ntok

        is_closed = gold.lower() in ("yes", "no")
        if is_closed:
            closed_tot += 1
            closed_ok += int(pred.lower().startswith(gold.lower()))
        else:
            f1_sum += token_f1(pred, gold)
        rows.append({"q": q, "gold": gold, "pred": pred, "closed": is_closed})
        if (i + 1) % 10 == 0:
            print(f"[bench] {i+1}/{args.n}")

    open_n = args.n - closed_tot
    report = {
        "model": args.model,
        "n": args.n,
        "load_seconds": round(load_s, 1),
        "tokens_per_sec": round(tok_total / gen_time, 1) if gen_time else 0,
        "avg_latency_sec": round(gen_time / args.n, 2),
        "closed_accuracy": round(closed_ok / closed_tot, 3) if closed_tot else None,
        "open_token_f1": round(f1_sum / open_n, 3) if open_n else None,
        "closed_n": closed_tot,
        "open_n": open_n,
    }
    print("\n" + "=" * 56)
    print(json.dumps(report, indent=2))
    print("=" * 56)
    if args.out:
        with open(args.out, "w") as f:
            json.dump({"report": report, "samples": rows[:20]}, f, indent=2)
        print(f"[bench] wrote {args.out}")


if __name__ == "__main__":
    main()
