"use client";

import { useEffect, useRef, useState } from "react";
import { LANGS, UI } from "./lib/i18n";
import { PROTOCOLS, MATERIALS, DARIJA_PHRASES, type Lang, type Protocol } from "./lib/knowledge";

type EngineState = "idle" | "loading" | "running" | "done";
type FileDL = { loaded?: number; total?: number; progress: number; status: string };
type Source = "upload" | "camera";

function fmtMB(b?: number) {
  if (!b) return "0";
  return (b / 1048576).toFixed(1);
}

export default function Page() {
  const [lang, setLang] = useState<Lang>("darija");
  const [img, setImg] = useState<string | null>(null);
  const [protoId, setProtoId] = useState<string>("minor_cut");
  const [assessment, setAssessment] = useState<string>("");
  const [engine, setEngine] = useState<EngineState>("idle");
  const [hasWebGPU, setHasWebGPU] = useState(false);

  // download progress (aggregated by bytes across all model files)
  const [dl, setDl] = useState<Record<string, FileDL>>({});
  const [pct, setPct] = useState(0);
  const [phase, setPhase] = useState("");
  const pctRef = useRef(0); // keep the bar monotonic → no flicker

  // camera
  const [source, setSource] = useState<Source>("upload");
  const [camOn, setCamOn] = useState(false);
  const [liveSeg, setLiveSeg] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const liveRef = useRef(false);

  const imgRef = useRef<HTMLImageElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);

  const t = UI[lang];
  const dir = LANGS.find((l) => l.id === lang)!.dir;
  const proto: Protocol = PROTOCOLS[protoId];

  useEffect(() => {
    import("./lib/inference").then((m) => setHasWebGPU(m.webgpuAvailable())).catch(() => {});
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- aggregated progress ----
  function resetProgress() {
    setDl({});
    setPct(0);
    pctRef.current = 0;
  }
  function onProgress(p: { file: string; progress: number; status: string; loaded?: number; total?: number }) {
    setDl((prev) => {
      const next = { ...prev, [p.file]: { loaded: p.loaded, total: p.total, progress: p.progress, status: p.status } };
      const files = Object.values(next);
      const withTotal = files.filter((f) => f.total && f.total > 0);
      let computed: number;
      if (withTotal.length) {
        const loaded = withTotal.reduce((a, f) => a + (f.loaded || 0), 0);
        const total = withTotal.reduce((a, f) => a + (f.total || 0), 0);
        computed = total ? (loaded / total) * 100 : 0;
      } else {
        computed = files.reduce((a, f) => a + f.progress, 0) / files.length;
      }
      const mono = Math.max(pctRef.current, Math.round(computed));
      pctRef.current = mono;
      setPct(mono);
      return next;
    });
  }

  function dlSummary() {
    const files = Object.values(dl).filter((f) => f.total);
    const loaded = files.reduce((a, f) => a + (f.loaded || 0), 0);
    const total = files.reduce((a, f) => a + (f.total || 0), 0);
    const active = Object.entries(dl).find(([, f]) => f.status === "progress" || f.status === "download");
    return { loaded, total, file: active?.[0] };
  }

  // ---- file upload ----
  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setSource("upload");
    stopCamera();
    setImg(URL.createObjectURL(f));
    setAssessment("");
    clearOverlay();
  }

  // ---- camera ----
  async function startCamera() {
    try {
      setSource("camera");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCamOn(true);
      // wait a tick for the <video> to mount
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (err: any) {
      setAssessment("⚠ camera: " + (err?.message || String(err)));
    }
  }
  function stopCamera() {
    liveRef.current = false;
    setLiveSeg(false);
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCamOn(false);
  }
  function frameToCanvas(): HTMLCanvasElement | null {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return null;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    return c;
  }
  function capture() {
    const c = frameToCanvas();
    if (!c) return;
    setImg(c.toDataURL("image/jpeg", 0.92));
    setSource("upload"); // freeze the captured still into the stage
    stopCamera();
    setAssessment("");
    clearOverlay();
  }

  function clearOverlay() {
    const c = overlayRef.current;
    if (c) c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  }

  // ---- inference: assess ----
  async function analyze() {
    const src = source === "camera" ? frameToCanvas() : imgRef.current;
    if (!src) return;
    const inf = await import("./lib/inference");
    setEngine("loading");
    setPhase(t.loadingModel);
    resetProgress();
    try {
      await inf.loadVLM(onProgress);
      setEngine("running");
      setPhase(t.assessment + "…");
      const q =
        lang === "fr" ? "Évaluez cette plaie." :
        lang === "ar" ? "قيّم هذا الجرح." :
        lang === "darija" ? "9iyem had jr7." : "Assess this wound.";
      const out = await inf.assessWound(src, q);
      setAssessment(out);
      autoPickProtocol(out);
      setEngine("done");
    } catch (err: any) {
      setAssessment("⚠ " + (err?.message || String(err)));
      setEngine("idle");
    }
  }

  function autoPickProtocol(text: string) {
    const s = text.toLowerCase();
    if (/burn|brûl|حرق|7ri9/.test(s)) setProtoId("burn");
    else if (/deep|severe|profond|artery|bleed|نزيف|3mi9|dem/.test(s)) setProtoId("deep_wound");
    else setProtoId("minor_cut");
  }

  // ---- inference: segment (still or live) ----
  async function segment() {
    const inf = await import("./lib/inference");
    setEngine("loading");
    setPhase(t.loadingModel);
    resetProgress();
    try {
      await inf.loadSAM(onProgress);
      if (source === "camera" && camOn) {
        // live loop
        setEngine("running");
        setPhase(t.segment + " (live)…");
        setLiveSeg(true);
        liveRef.current = true;
        runLiveSegment(inf);
      } else {
        const src = imgRef.current!;
        setEngine("running");
        setPhase(t.segment + "…");
        const { mask, width, height } = await inf.segmentWound(src);
        drawMask(mask, width, height, src.naturalWidth, src.naturalHeight);
        setEngine("done");
      }
    } catch (err: any) {
      setAssessment("⚠ " + (err?.message || String(err)));
      setEngine("idle");
    }
  }

  async function runLiveSegment(inf: any) {
    while (liveRef.current && camOn) {
      const frame = frameToCanvas();
      if (frame) {
        try {
          const { mask, width, height } = await inf.segmentWound(frame);
          drawMask(mask, width, height, frame.width, frame.height);
        } catch {
          /* skip a frame on error */
        }
      }
      await new Promise((r) => setTimeout(r, 250)); // ~few fps, GPU-friendly
    }
  }
  function toggleLive() {
    if (liveSeg) {
      liveRef.current = false;
      setLiveSeg(false);
      clearOverlay();
    } else {
      segment();
    }
  }

  function drawMask(mask: Uint8Array, w: number, h: number, outW: number, outH: number) {
    const c = overlayRef.current!;
    c.width = outW;
    c.height = outH;
    const ctx = c.getContext("2d")!;
    const id = ctx.createImageData(w, h);
    for (let i = 0; i < mask.length; i++) {
      const on = mask[i] === 1;
      id.data[i * 4] = 45; id.data[i * 4 + 1] = 212; id.data[i * 4 + 2] = 191;
      id.data[i * 4 + 3] = on ? 130 : 0;
    }
    const tmp = document.createElement("canvas");
    tmp.width = w; tmp.height = h;
    tmp.getContext("2d")!.putImageData(id, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(tmp, 0, 0, c.width, c.height);
  }

  const busy = engine === "loading" || engine === "running";
  const sum = dlSummary();

  return (
    <div className="wrap" dir={dir}>
      <header className="top">
        <div className="brand">
          <div className="logo">🩺</div>
          <div>
            <h1>{t.title}</h1>
            <div className="sub">{t.subtitle}</div>
          </div>
        </div>
        <div className="langs">
          {LANGS.map((l) => (
            <button key={l.id} className={l.id === lang ? "on" : ""} onClick={() => setLang(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
      </header>

      <div className="badges">
        <span className="badge green">{t.offline}</span>
        <span className={`badge ${hasWebGPU ? "teal" : "amber"}`}>⚡ {t.engine}: {hasWebGPU ? "WebGPU" : "WASM"}</span>
      </div>

      <div className="grid">
        {/* LEFT: source (upload / live camera) + actions */}
        <div className="card">
          <div className="srcTabs">
            <button className={source === "upload" ? "on" : ""} onClick={() => { setSource("upload"); stopCamera(); }}>🖼 {t.upload}</button>
            <button className={source === "camera" ? "on" : ""} onClick={startCamera}>🎥 Live</button>
          </div>

          <div className="stage">
            {source === "camera" && camOn ? (
              <>
                <video ref={videoRef} playsInline muted />
                <canvas ref={overlayRef} className="overlay" />
                {liveSeg && <span className="liveTag">● LIVE SEG</span>}
              </>
            ) : img ? (
              <label htmlFor="file" style={{ display: "contents" }}>
                <img ref={imgRef} src={img} alt="wound" crossOrigin="anonymous" />
                <canvas ref={overlayRef} className="overlay" />
              </label>
            ) : (
              <label className="drop" htmlFor="file">
                <div className="dropIcon">⬆️</div>
                {t.upload}
                <div className="sub">JPG / PNG · {LANGS.find(l=>l.id===lang)!.label}</div>
              </label>
            )}
          </div>
          <input id="file" type="file" accept="image/*" capture="environment" hidden onChange={onFile} />

          <div className="btns">
            {source === "camera" && camOn ? (
              <>
                <button className="act" onClick={capture}>📸 Capture</button>
                <button className={`act ghost ${liveSeg ? "active" : ""}`} onClick={toggleLive}>
                  {liveSeg ? "⏹ Stop live" : "✂️ " + t.segment + " (live)"}
                </button>
                <button className="act ghost" onClick={stopCamera}>✕</button>
              </>
            ) : (
              <>
                <button className="act" onClick={analyze} disabled={!img || busy}>🔍 {t.analyze}</button>
                <button className="act ghost" onClick={segment} disabled={!img || busy}>✂️ {t.segment}</button>
              </>
            )}
          </div>
        </div>

        {/* RIGHT: AI assessment */}
        <div className="card">
          <h2>🤖 {t.assessment}</h2>
          <div className="assessment">
            {assessment || <span className="sub">{lang === "darija" ? "7mmel taswira wlla 7el camera o 9bel 3la \"7llel jr7\"." : t.analyze}</span>}
          </div>
        </div>

        {/* Materials */}
        <div className="card">
          <h2>🧰 {t.materials}</h2>
          <div className="tabs">
            {Object.values(PROTOCOLS).map((p) => (
              <button key={p.id} className={p.id === protoId ? "on" : ""} onClick={() => setProtoId(p.id)}>
                {p.label[lang]}
              </button>
            ))}
          </div>
          {proto.materials.map((mid) => {
            const m = MATERIALS[mid];
            return (
              <div className="mat" key={mid}>
                <div className="em">{m.emoji}</div>
                <div>
                  <div className="n">{m.name[lang]}</div>
                  <div className="l">{m.looksLike[lang]}</div>
                  <div className="d">🗣 {m.name.darija}</div>
                  {m.note && <div className="l">ℹ {m.note[lang]}</div>}
                </div>
              </div>
            );
          })}
        </div>

        {/* Steps + red flags */}
        <div className="card">
          <h2>📋 {t.steps}</h2>
          <ol className="steps">
            {proto.steps.map((s) => (
              <li key={s.order}>{s.text[lang]}</li>
            ))}
          </ol>
          <h2 style={{ marginTop: 18 }}>🚨 {t.redFlags}</h2>
          <ul className="flags">
            {proto.redFlags[lang].map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>

        {/* Darija phrases */}
        <div className="card" style={{ gridColumn: "1 / -1" }}>
          <h2>🗣 {t.phrases}</h2>
          <div className="phraseGrid">
            {DARIJA_PHRASES.map((p, i) => (
              <div className="phrase" key={i}>
                <span className="dj">{p.darija}</span>
                <span className="tr">{lang === "fr" ? p.fr : p.en}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="disclaimer">⚠ {t.disclaimer}</div>
      <footer className="foot">SahhaAI · Apache-2.0 · © 2026 Jad Tounsi El Azzouzi · 🇲🇦 for the Moroccan AI community</footer>

      {/* ---- Loading modal with REAL aggregated % ---- */}
      {engine === "loading" && (
        <div className="loadModal">
          <div className="loadCard">
            <div className="ring" style={{ ["--p" as any]: `${pct}%` }}>
              <span>{pct}<small>%</small></span>
            </div>
            <div className="loadTitle">{phase}</div>
            <div className="loadBar"><div style={{ width: `${pct}%` }} /></div>
            <div className="loadMeta">
              {sum.total > 0
                ? `${fmtMB(sum.loaded)} / ${fmtMB(sum.total)} MB`
                : "preparing…"}
              {sum.file ? ` · ${sum.file.split("/").pop()}` : ""}
            </div>
            <div className="loadHint">First time only — cached for offline use after this.</div>
          </div>
        </div>
      )}
    </div>
  );
}
