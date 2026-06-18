# SahhaAI — Local MLX inference (Apple Silicon)

Run the full pipeline **on your Mac**, no internet (after first download). This is the engine for the live demo.

## Setup

```bash
cd mlx
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

## 1) Wound assessment (VLM)

```bash
python run_wound_vlm.py --image ../data/sample_wound.jpg --lang darija
# bigger / medical model if you have RAM:
python run_wound_vlm.py --image ../data/sample_wound.jpg --model mlx-community/medgemma-4b-it-4bit
```

Languages: `darija` · `fr` · `ar` · `en`.

## 2) Wound segmentation (SAM)

Download a lightweight checkpoint once:
- **LiteMedSAM** — https://github.com/bowang-lab/MedSAM (medical, recommended)
- **MobileSAM** — https://github.com/ChaoningZhang/MobileSAM (`vit_t`)

```bash
python run_segmentation.py --image ../data/sample_wound.jpg --checkpoint lite_medsam.pth --out wound_mask.png
```

## Why MLX here, WebGPU in the browser

| | MLX (this folder) | Browser (WebGPU) |
|---|---|---|
| Speed | Fastest on M-series | Good, portable |
| Model size | 3–4B (Qwen2.5-VL / MedGemma) | ~0.5–2B (SmolVLM) |
| Install | Python env | none — just a browser |
| Best for | The demo, clinic workstation | Field nurse on any laptop/phone |

Both run **fully offline** and keep patient data on the device.

— *Jad Tounsi El Azzouzi*
