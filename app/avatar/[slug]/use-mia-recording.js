"use client";

import { useEffect, useRef, useState } from "react";

const formats = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

function release(session) {
  clearTimeout(session.timer);
  session.stream?.getTracks().forEach((track) => track.stop());
}

export function useMiaRecording(enabled, onTranscript, onError, slug) {
  const [available, setAvailable] = useState(false);
  const [phase, setPhase] = useState("idle");
  const sessionRef = useRef(null);

  useEffect(() => {
    if (!enabled) return;
    setAvailable(Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder));
    return () => {
      const session = sessionRef.current;
      sessionRef.current = null;
      if (!session) return;
      session.controller.abort();
      release(session);
      if (session.recorder?.state === "recording") session.recorder.stop();
    };
  }, [enabled]);

  async function toggle() {
    const active = sessionRef.current;
    if (active) {
      if (active.recorder?.state === "recording") active.recorder.stop();
      return;
    }

    const session = { controller: new AbortController() };
    sessionRef.current = session;
    setPhase("starting");
    onError("");
    try {
      session.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (sessionRef.current !== session) { release(session); return; }
      const mimeType = formats.find((format) => MediaRecorder.isTypeSupported(format));
      const recorder = new MediaRecorder(session.stream, mimeType ? { mimeType } : {});
      session.recorder = recorder;
      const chunks = [];
      recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
      recorder.onstop = async () => {
        release(session);
        if (sessionRef.current !== session) return;
        setPhase("transcribing");
        try {
          const audio = new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type });
          const response = await fetch(slug ? "/api/mia-transcribe?avatar=" + encodeURIComponent(slug) : "/api/mia-transcribe", { method: "POST", body: audio, signal: session.controller.signal });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error);
          if (sessionRef.current === session) {
            if (data.text?.trim()) onTranscript(data.text);
            else onError("Non ho sentito parole. Riprova.");
          }
        } catch (error) {
          if (!session.controller.signal.aborted) onError(error.message || "Trascrizione non disponibile.");
        } finally {
          if (sessionRef.current === session) { sessionRef.current = null; setPhase("idle"); }
        }
      };
      recorder.onerror = () => {
        if (sessionRef.current !== session) return;
        sessionRef.current = null;
        release(session);
        setPhase("idle");
        onError("Registrazione non disponibile. Puoi scrivere la domanda.");
      };
      recorder.start();
      setPhase("recording");
      session.timer = setTimeout(() => { if (recorder.state === "recording") recorder.stop(); }, 15000);
    } catch (error) {
      release(session);
      if (sessionRef.current !== session) return;
      sessionRef.current = null;
      setPhase("idle");
      onError(error.name === "NotAllowedError" ? "Consenti il microfono oppure scrivi la domanda." : "Registrazione non disponibile. Puoi scrivere la domanda.");
    }
  }

  return { available, phase, toggle };
}
