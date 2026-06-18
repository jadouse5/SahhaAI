# Model Card — SahhaAI

SahhaAI composes existing open models; it does not train new weights (v1).

## Components

| Role | Model | Params | License | Where |
|---|---|---|---|---|
| VLM (browser) | SmolVLM-256M-Instruct (ONNX) | 256M | Apache-2.0 | WebGPU via transformers.js (~150–250MB DL) |
| VLM (local) | Qwen2.5-VL-3B-Instruct (4-bit) | 3B | Apache-2.0 | MLX |
| VLM (optional, medical) | MedGemma-4B-it | 4B | Gemma terms | MLX |
| Segmentation (browser) | SlimSAM-77 | 77M | Apache-2.0 | WebGPU |
| Segmentation (local) | LiteMedSAM / MobileSAM | ~10M enc | Apache-2.0 | torch/MPS |

## Inputs / outputs
- **Input:** one wound/injury photo (+ optional text question), language choice.
- **Output:** free-text assessment (type / severity / red flags / one-line rec), a segmentation mask overlay, and rule-based care steps + materials from the curated knowledge base.

## Knowledge base
- Hand-authored field protocols (minor cut, deep wound/bleeding, burn) cross-checked against WHO basic wound-management and first-aid guidance.
- Material list grounded in what Moroccan rural clinics/souks/homes actually stock, with Darija names.
- **Pending:** licensed-clinician sign-off per deployment region (see SAFETY.md).

## Evaluation status
- v1 is a **hackathon prototype**. No formal clinical accuracy benchmark yet.
- Recommended next step: curated wound-image eval set + clinician rating of outputs.

## Known risks
- VLM hallucination; sensitivity to image quality; English/medical bias of base models; Darija coverage is partial.

## Ethical stance
- Human-in-the-loop required. Privacy by architecture. Free & open (Apache-2.0).

— *Jad Tounsi El Azzouzi*
