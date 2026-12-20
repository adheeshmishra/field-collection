import React, { useRef, useEffect, useState } from "react";
import { Camera, Upload, X } from "lucide-react";
import { compressPhoto, keepPhotos } from "../services/photos";

export default function FieldPhotos({ row, onChange }) {
  const photos = row.photos || [];
  const [live, setLive] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const stream = useRef(),
    video = useRef(),
    file = useRef(),
    mounted = useRef(true);
  function stop() {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }
  useEffect(
    () => () => {
      mounted.current = false;
      stop();
    },
    [],
  );
  async function start() {
    setError("");
    setBusy(true);
    try {
      const feed = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      stream.current = feed;
      if (!mounted.current) {
        stop();
        return;
      }
      video.current.srcObject = feed;
      setLive(true);
      await video.current.play();
    } catch {
      stop();
      setLive(false);
      setError(
        "Camera unavailable. Allow camera access on HTTPS or localhost, or upload a photo.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function add(input, source) {
    if (!input || photos.length >= 4) return;
    setBusy(true);
    setError("");
    const date = new Date().toISOString();
    try {
      const data = await compressPhoto(input);
      if (!mounted.current) return;
      onChange({
        photos: [...photos, data],
        photoDates: [
          ...photos.map((_, i) => row.photoDates?.[i] ?? null),
          date,
        ],
        photoSources: [
          ...photos.map((_, i) => row.photoSources?.[i] || "upload"),
          source,
        ],
      });
      stop();
      setLive(false);
    } catch {
      setError("Could not read the picture. Try again or select a JPEG.");
    } finally {
      setBusy(false);
    }
  }
  function remove(index) {
    const keep = photos.map((_, i) => i).filter((i) => i !== index);
    onChange(keepPhotos(row, keep));
  }
  return (
    <div className="fieldPhotos">
      <h3>Field photographs · {photos.length}/4</h3>
      <video ref={video} hidden={!live} muted playsInline />
      {photos.length < 4 && (
        <div className="row tabs">
          {live ? (
            <>
              <button
                className="primary"
                disabled={busy}
                onClick={() => add(video.current, "camera")}
              >
                <Camera />
                Take photo
              </button>
              <button
                onClick={() => {
                  stop();
                  setLive(false);
                }}
              >
                Close camera
              </button>
            </>
          ) : (
            <>
              <button disabled={busy} onClick={start}>
                <Camera />
                Capture picture
              </button>
              <button disabled={busy} onClick={() => file.current.click()}>
                <Upload />
                Upload photo
              </button>
              <input
                hidden
                ref={file}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  add(e.target.files[0], "upload");
                  e.target.value = "";
                }}
              />
            </>
          )}
        </div>
      )}
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      <div className="row tabs">
        {photos.map((src, i) => (
          <button
            key={i}
            disabled={busy}
            onClick={() => remove(i)}
            aria-label={"Remove photo " + (i + 1)}
          >
            <img src={src} alt="" width="62" />
            {row.photoSources?.[i] === "camera" ? "Camera" : "Upload"}
            <X />
          </button>
        ))}
      </div>
      <small>Public images are listed separately in the report.</small>
    </div>
  );
}
