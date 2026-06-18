#!/usr/bin/env python3
"""SahhaAI — local wound assessment on Apple Silicon via MLX-VLM.

Runs a small Vision-Language Model fully on-device (M-series GPU). No network
after the first model download. Built for the live hackathon demo on the
author's M3 Max.

    python run_wound_vlm.py --image ../data/sample_wound.jpg --lang darija

Model: mlx-community/Qwen2.5-VL-3B-Instruct-4bit  (~2.3 GB, 4-bit)
Upgrade for clinics with more RAM:  --model mlx-community/medgemma-4b-it-4bit

Author: Jad Tounsi El Azzouzi · Apache-2.0
"""
import argparse, sys

DEFAULT_MODEL = "mlx-community/Qwen2.5-VL-3B-Instruct-4bit"

PROMPTS = {
    "en": "Assess this wound for a nurse with no internet. Give: 1) wound type, "
          "2) severity + RED FLAGS (heavy bleeding, infection, exposed tissue), "
          "3) one-line recommendation. Under 90 words. You are decision support, not a doctor.",
    "fr": "Évaluez cette plaie pour une infirmière sans internet. Donnez : 1) type de plaie, "
          "2) gravité + signes d'alerte (saignement, infection, tissu exposé), "
          "3) recommandation en une ligne. Moins de 90 mots. Vous êtes une aide à la décision, pas un médecin.",
    "ar": "قيّم هذا الجرح لممرضة بدون إنترنت. أعطِ: 1) نوع الجرح، 2) الخطورة وعلامات الخطر "
          "(نزيف، عدوى، نسيج مكشوف)، 3) توصية في سطر واحد. أقل من 90 كلمة. أنت دعم للقرار لا طبيب.",
    "darija": "9iyem had jr7 l momarriDa bla internet. 3Ti: 1) chno no3 dyal jr7, "
              "2) ch7al khTir o 3lamat lkhTar (dem bezzaf, microb, l7em barz), "
              "3) tawSiya f sTr. 9el mn 90 kelma. nta kat3awn f l9rar machi Tbib.",
}


def main():
    ap = argparse.ArgumentParser(description="SahhaAI local wound VLM (MLX)")
    ap.add_argument("--image", required=True, help="path to wound photo")
    ap.add_argument("--lang", default="darija", choices=list(PROMPTS))
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--max-tokens", type=int, default=256)
    ap.add_argument("--question", default=None, help="override prompt")
    args = ap.parse_args()

    try:
        from mlx_vlm import load, generate
        from mlx_vlm.prompt_utils import apply_chat_template
        from mlx_vlm.utils import load_config
    except ImportError:
        sys.exit("mlx-vlm not installed. Run: pip install -r requirements.txt")

    print(f"[SahhaAI] loading {args.model} on Apple Silicon … (first run downloads weights)")
    model, processor = load(args.model)
    config = load_config(args.model)

    prompt = args.question or PROMPTS[args.lang]
    formatted = apply_chat_template(processor, config, prompt, num_images=1)

    print("[SahhaAI] running locally — nothing leaves this machine\n")
    out = generate(
        model, processor, formatted, image=[args.image],
        max_tokens=args.max_tokens, temperature=0.2, verbose=False,
    )
    text = out.text if hasattr(out, "text") else str(out)
    print("=" * 60)
    print(text.strip())
    print("=" * 60)
    print("\n⚠ Decision support — does not replace a clinician. Evacuate severe cases.")


if __name__ == "__main__":
    main()
