"use client";
import { useEffect, useRef, useState } from "react";

const MAX_BYTES = 190 * 1024; // the door takes up to 200 KB
const WIDTH = 480;

/** Shrinks any image to a door-friendly JPEG: 480 px wide, quality lowered until it fits. */
async function toDoorJpeg(source: CanvasImageSource, w: number, h: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = Math.round((h / w) * WIDTH);
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
  for (let q = 0.9; q >= 0.4; q -= 0.1) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error("Could not make the photo small enough");
}

export default function FaceCapture({ action }: { action: (fd: FormData) => Promise<void> }) {
  const video = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function startCamera() {
    setProblem(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false });
      setStream(s);
      setPhoto(null);
      setPreview(null);
      requestAnimationFrame(() => { if (video.current) { video.current.srcObject = s; void video.current.play(); } });
    } catch {
      setProblem("The camera could not start. Allow the camera in the browser, or choose a photo file below.");
    }
  }

  async function take() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const blob = await toDoorJpeg(v, v.videoWidth, v.videoHeight);
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
    setPhoto(blob);
    setPreview(URL.createObjectURL(blob));
  }

  async function choose(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    try {
      const bitmap = await createImageBitmap(file);
      const blob = await toDoorJpeg(bitmap, bitmap.width, bitmap.height);
      setPhoto(blob);
      setPreview(URL.createObjectURL(blob));
    } catch {
      setProblem("This file could not be read as a photo.");
    }
  }

  async function save() {
    if (!photo) return;
    setSaving(true);
    const fd = new FormData();
    fd.set("photo", photo, "face.jpg");
    await action(fd);
    setSaving(false);
  }

  return (
    <div className="card stack">
      {problem && <div className="flash err" style={{ margin: 0 }}>{problem}</div>}
      {stream && (
        <>
          <video ref={video} playsInline muted style={{ width: "100%", maxWidth: 480, borderRadius: 12, background: "#000" }} />
          <div><button className="primary" style={{ minHeight: 52 }} onClick={take}>Take photo</button></div>
        </>
      )}
      {preview && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="New photo" style={{ width: "100%", maxWidth: 320, borderRadius: 12 }} />
          <div className="row">
            <button className="primary" style={{ minHeight: 52 }} onClick={save} disabled={saving}>{saving ? "Saving..." : "Use this photo"}</button>
            <button onClick={startCamera} disabled={saving}>Take another</button>
          </div>
        </>
      )}
      {!stream && !preview && <div><button className="primary" style={{ minHeight: 52 }} onClick={startCamera}>Open camera</button></div>}
      <div>
        <label htmlFor="file">Or choose a photo file</label>
        <div><input id="file" type="file" accept="image/*" onChange={(e) => void choose(e.target.files?.[0])} style={{ marginTop: 6, paddingTop: 8 }} /></div>
      </div>
    </div>
  );
}
