// SahhaAI in-browser inference — REAL WebGPU via @huggingface/transformers.
// Two models, both downloaded once then cached for fully-offline use:
//   1. VLM         — SmolVLM-Instruct (ONNX) → wound description / Q&A
//   2. Segmentation — SlimSAM (Xenova/slimsam-77-uniform) → wound mask
//
// All inference is local to the device. Nothing is uploaded. This file is
// imported only on the client (the page marks "use client").

// Load transformers.js from a CDN at RUNTIME (browser only) instead of bundling
// it. Bundling it breaks `next build` (onnxruntime-web uses import.meta). The
// `webpackIgnore` hint keeps webpack from touching this import. The CDN script
// + model weights are cached by the service worker → still works offline after
// the first load.
const TJS_URL = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";
let _tjs: any = null;
async function tjs(): Promise<any> {
  if (_tjs) return _tjs;
  _tjs = await import(/* webpackIgnore: true */ /* @vite-ignore */ TJS_URL);
  return _tjs;
}

export type Progress = (p: {
  file: string;
  progress: number; // 0..100 for this file
  status: string; // "initiate" | "download" | "progress" | "done" | "ready"
  loaded?: number; // bytes
  total?: number; // bytes
}) => void;

// Tiny VLM that actually loads fast on a phone/laptop (~150-250MB).
// Swap to "HuggingFaceTB/SmolVLM-500M-Instruct" for a bit more quality.
const VLM_ID = "HuggingFaceTB/SmolVLM-256M-Instruct";
const SAM_ID = "Xenova/slimsam-77-uniform"; // 77M lightweight SAM

// ---- lazy singletons so the heavy load happens once ----
let vlm: { processor: any; model: any } | null = null;
let sam: { processor: any; model: any } | null = null;

export function webgpuAvailable(): boolean {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

function fwd(cb?: Progress) {
  return (info: any) => {
    const i = info as any;
    if (cb && i.file) {
      cb({
        file: i.file,
        progress: i.progress ?? (i.status === "done" || i.status === "ready" ? 100 : 0),
        status: info.status,
        loaded: i.loaded,
        total: i.total,
      });
    }
  };
}

export async function loadVLM(cb?: Progress) {
  if (vlm) return vlm;
  const { AutoProcessor, AutoModelForVision2Seq } = await tjs();
  const device = webgpuAvailable() ? "webgpu" : "wasm";
  const processor = await AutoProcessor.from_pretrained(VLM_ID, { progress_callback: fwd(cb) });
  // Mixed precision per the official SmolVLM WebGPU demo: keep the vision
  // encoder accurate (fp16), quantize the decoder hard (q4) to shrink download.
  const model = await AutoModelForVision2Seq.from_pretrained(VLM_ID, {
    dtype:
      device === "webgpu"
        ? { embed_tokens: "fp16", vision_encoder: "fp16", decoder_model_merged: "q4" }
        : { embed_tokens: "fp16", vision_encoder: "fp16", decoder_model_merged: "q8" },
    device,
    progress_callback: fwd(cb),
  });
  vlm = { processor, model };
  return vlm;
}

// Structured prompt steering the VLM toward field wound-triage output.
const SYSTEM = `You are a wound-care triage aid for nurses in remote clinics with no internet.
Look at the wound photo and answer briefly and concretely:
1) Wound type (cut / abrasion / burn / puncture / deep wound).
2) Apparent severity (minor / moderate / severe) and any RED FLAGS (heavy bleeding, signs of infection, exposed tissue).
3) One-line recommendation.
You are decision support, not a doctor. Keep it under 90 words.`;

export async function assessWound(image: HTMLImageElement | HTMLCanvasElement, question: string): Promise<string> {
  const { processor, model } = await loadVLM();
  const { RawImage } = await tjs();
  const img = await RawImage.fromCanvas(toCanvas(image));
  // SmolVLM's chat template requires every message's `content` to be a LIST of
  // typed parts and has no system role — a string `content` throws
  // "Expected iterable ... got StringValue". So fold the instructions into the
  // single user turn's text part.
  const messages = [
    {
      role: "user",
      content: [
        { type: "image" },
        { type: "text", text: `${SYSTEM}\n\n${question || "Assess this wound."}` },
      ],
    },
  ];
  const text = processor.apply_chat_template(messages, { add_generation_prompt: true });
  const inputs = await processor(text, [img], { do_image_splitting: false });
  const out = await model.generate({ ...inputs, max_new_tokens: 256, do_sample: false });
  const decoded: string[] = processor.batch_decode(
    out.slice(null, [inputs.input_ids.dims.at(-1), null]),
    { skip_special_tokens: true }
  );
  return (decoded[0] || "").trim();
}

// ---- Segmentation ----
export async function loadSAM(cb?: Progress) {
  if (sam) return sam;
  const { SamModel, AutoProcessor } = await tjs();
  const device = webgpuAvailable() ? "webgpu" : "wasm";
  const model = await SamModel.from_pretrained(SAM_ID, { dtype: "fp16", device, progress_callback: fwd(cb) });
  const processor = await AutoProcessor.from_pretrained(SAM_ID, { progress_callback: fwd(cb) });
  sam = { processor, model };
  return sam;
}

// Segment around a click point (defaults to image center = the wound the
// nurse framed). Returns a binary mask + the score.
export async function segmentWound(
  image: HTMLImageElement | HTMLCanvasElement,
  point?: [number, number]
): Promise<{ mask: Uint8Array; width: number; height: number; score: number }> {
  const { processor, model } = await loadSAM();
  const { RawImage } = await tjs();
  const canvas = toCanvas(image);
  const img = await RawImage.fromCanvas(canvas);
  const pt = point ?? [canvas.width / 2, canvas.height / 2];
  const inputs = await processor(img, { input_points: [[[pt[0], pt[1]]]], input_labels: [[1]] });
  const outputs = await model(inputs);
  const masks = await processor.post_process_masks(
    outputs.pred_masks,
    inputs.original_sizes,
    inputs.reshaped_input_sizes
  );
  const scores = outputs.iou_scores.data as Float32Array;
  // pick the best of the 3 candidate masks
  let best = 0;
  for (let i = 1; i < scores.length; i++) if (scores[i] > scores[best]) best = i;
  const m = masks[0]; // RawImage-like, channels = candidate masks
  const { width, height } = m;
  const data = m.data as Uint8Array;
  const channels = data.length / (width * height);
  const out = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) out[i] = data[i * channels + best] > 0 ? 1 : 0;
  return { mask: out, width, height, score: scores[best] ?? 0 };
}

function toCanvas(src: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  if (src instanceof HTMLCanvasElement) return src;
  const c = document.createElement("canvas");
  c.width = src.naturalWidth || src.width;
  c.height = src.naturalHeight || src.height;
  c.getContext("2d")!.drawImage(src, 0, 0);
  return c;
}
