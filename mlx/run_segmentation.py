#!/usr/bin/env python3
"""SahhaAI — local wound segmentation (LiteMedSAM / SAM) on Apple Silicon.

Segments the wound region and saves an overlay PNG. Uses MPS (Apple GPU) when
available, else CPU. Fully offline after the checkpoint is downloaded once.

    # 1) get a lightweight checkpoint (one time, online):
    #    LiteMedSAM:  https://github.com/bowang-lab/MedSAM  (lite_medsam.pth)
    #    or MobileSAM: https://github.com/ChaoningZhang/MobileSAM
    python run_segmentation.py --image ../data/sample_wound.jpg \
        --checkpoint lite_medsam.pth --out wound_mask.png

Author: Jad Tounsi El Azzouzi · Apache-2.0
"""
import argparse, sys
import numpy as np


def pick_device():
    import torch
    if torch.backends.mps.is_available():
        return "mps"
    return "cpu"


def main():
    ap = argparse.ArgumentParser(description="SahhaAI local wound segmentation")
    ap.add_argument("--image", required=True)
    ap.add_argument("--checkpoint", required=True, help="LiteMedSAM / MobileSAM / SAM .pth")
    ap.add_argument("--model-type", default="vit_t", help="vit_t (lite/mobile) | vit_b | vit_h")
    ap.add_argument("--out", default="wound_mask.png")
    args = ap.parse_args()

    try:
        import torch, cv2
        from segment_anything import sam_model_registry, SamPredictor
    except ImportError:
        sys.exit("Deps missing. Run: pip install -r requirements.txt")

    device = pick_device()
    print(f"[SahhaAI] segmentation on device: {device}")

    img = cv2.cvtColor(cv2.imread(args.image), cv2.COLOR_BGR2RGB)
    h, w = img.shape[:2]

    sam = sam_model_registry[args.model_type](checkpoint=args.checkpoint).to(device)
    predictor = SamPredictor(sam)
    predictor.set_image(img)

    # default prompt = center point (the wound the nurse framed) + a soft box
    pt = np.array([[w // 2, h // 2]])
    box = np.array([w * 0.2, h * 0.2, w * 0.8, h * 0.8])
    masks, scores, _ = predictor.predict(
        point_coords=pt, point_labels=np.array([1]), box=box, multimask_output=True
    )
    best = int(np.argmax(scores))
    mask = masks[best]
    print(f"[SahhaAI] best mask score: {scores[best]:.3f}, area: {int(mask.sum())} px")

    overlay = img.copy()
    overlay[mask] = (0.5 * overlay[mask] + 0.5 * np.array([45, 212, 191])).astype(np.uint8)
    cv2.imwrite(args.out, cv2.cvtColor(overlay, cv2.COLOR_RGB2BGR))
    print(f"[SahhaAI] saved overlay → {args.out}")
    print("\n⚠ Decision support — does not replace a clinician.")


if __name__ == "__main__":
    main()
