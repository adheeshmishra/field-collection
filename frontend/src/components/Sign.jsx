import React, { useEffect, useRef } from "react";
import SignaturePad from "signature_pad";
export default function Sign({ data, save }) {
  const canvas = useRef(),
    pad = useRef();
  useEffect(() => {
    const p = (pad.current = new SignaturePad(canvas.current));
    if (data) p.fromDataURL(data, { ratio: 1 });
    p.addEventListener("endStroke", () => save(p.toDataURL()));
    return () => p.off();
  }, []);
  return (
    <>
      <canvas ref={canvas} width="600" height="160" />
      <button
        onClick={() => {
          pad.current.clear();
          save("");
        }}
      >
        Clear signature
      </button>
    </>
  );
}
