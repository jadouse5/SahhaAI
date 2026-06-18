# SahhaAI — Fine-tuning Benchmark (doctoria-rally-ai)

**Model:** SmolVLM-256M-Instruct · **LoRA**, 3 epochs · **Data:** VQA-RAD (radiology VQA)
**Trained locally** on Apple M3 Max (MPS): ~36 min, train loss **7.32 → 1.21**.
**Eval:** 60 VQA-RAD test questions, greedy decoding.

| Metric | Base | Fine-tuned (doctoria-rally-ai) | Δ |
|---|---|---|---|
| Closed-ended accuracy (yes/no) | 0.610 | 0.439 | 🔻 −0.171 |
| Open-ended token-F1 | 0.208 | 0.228 | 🔺 +0.020 |
| Avg latency / question | 0.38 s | **0.12 s** | 🔺 3.2× faster |
| Tokens/sec (MPS) | 28.9 | 19.0 | — |

## What the numbers actually mean (read the predictions, not just the score)

- **The fine-tune worked mechanically.** Loss converged 7.3→1.2; the model learned VQA-RAD's
  **terse answer format** (clean `yes`/`no` instead of the base model's "Yes, there is an aortic
  aneurysm visible in the image…"). Open-ended F1 improved.
- **Base's higher closed score is partly an artifact.** The base model **says "yes" to almost
  everything**; since ~half the closed questions are "yes", it banks easy points while being wrong
  on the "no" cases.
- **256M is too small for real radiology discrimination.** After fine-tuning, the model adopted the
  dataset's *format* but, lacking the visual capacity to actually read the scan, **collapsed toward
  the "no" prior** — so closed accuracy fell. This is expected for a 256M VLM on a hard medical task.

## Takeaways
1. The **end-to-end pipeline is proven**: train → evaluate → (publish) all work locally on a Mac.
2. For **real clinical accuracy**, scale the model: SmolVLM-500M, or **Qwen2.5-VL-3B / MedGemma-4B**
   via the local MLX inference path (`mlx/run_wound_vlm.py`). 256M is a proof-of-concept.
3. Mitigations to try on 256M: fewer epochs (1–2) to avoid prior-collapse, class-balanced sampling
   of yes/no, train the vision projector too, and evaluate with a yes/no-constrained decoder.
4. The honest story for the pitch: *"on-device fine-tuning runs in 36 min on a laptop; the small
   model demonstrates the workflow, and the architecture scales to clinical-grade models offline."*

Raw reports: `bench_before.json`, `bench_after.json` (includes sample predictions).

— *Jad Tounsi El Azzouzi*
