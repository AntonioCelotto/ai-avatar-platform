"use client";

import { ETHRASOL_SLUG } from '../../lib/ethrasol-catalog.js';
import { purchaseRequirements } from '../../lib/ethrasol-purchase-intake.js';
import {createEsmeraldaTranscriptReader,esmeraldaMicrophoneError} from '../../lib/esmeralda-voice-input.js';
import {esmeraldaSpeech} from '../../lib/esmeralda-speech.js';

import { useEffect, useRef, useState } from "react";
import CupDemoPanel from "./cup-demo-panel";
import PharmacyDemoPanel from "./pharmacy-demo-panel";
import { MIA_MODES, MIA_PUBLIC_SLUG, formatMiaTimer, parseMiaTimer } from "../../lib/mia-public.js";
import "./mia-public.css";
import { useMiaRecording } from "./use-mia-recording";
import { miaBusinessMessage } from "../../lib/mia-quote.js";
import { speechOnset } from "../../lib/audio-onset.js";
import { miaSpeechSegments } from "../../lib/mia-speech.js";
import { MIA_PROGRESSIVE_TYPE, readTextLines } from "../../lib/mia-progressive.js";

const miaStop = /^(?:mia[ ,]+)?(?:stop|fermati|basta)(?:[ ,]+mia)?[.! ]*$/i;
const miaWake = /^ciao[ ,]+mia(?:[.!?, ]+|$)/i;

function miaGreeting(mode) {
  return { role: "assistant", content: MIA_MODES[mode].welcome };
}

export default function CustomAssistant({ tenant, immersive = false, onPresentation, catalogContext, ethrasolToken, speechVideoRef, speechActivityRef, progressiveSpeech = false }) {
  const isMia = tenant.slug === MIA_PUBLIC_SLUG;
  const isEsmeralda=tenant.slug===ETHRASOL_SLUG;
  const managedPlayback = isMia || progressiveSpeech;
  const [miaMode, setMiaMode] = useState("casa");
  const [messages, setMessages] = useState(() => isMia ? [miaGreeting("casa")] : [{ role: "assistant", content: tenant.welcomeMessage }]);
  const [timerDeadline, setTimerDeadline] = useState(null);
  const [awaitingTimerDuration, setAwaitingTimerDuration] = useState(false);
  const [preparingVoice, setPreparingVoice] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const modeHistoryRef = useRef({});
  const messageListRef = useRef(null);
  const chatRequestRef = useRef(null);
  const voiceRequestRef = useRef(null);
  const announceTimerRef = useRef(() => {});
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [micError, setMicError] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [canUseSpeech, setCanUseSpeech] = useState(false);
  const [preferRecording, setPreferRecording] = useState(false);
  const [shareNotice, setShareNotice] = useState("");
  const recognitionRef = useRef(null);
  const audioRef = useRef(null);
  const audioUnlockedRef = useRef(false);
  const speechSequenceRef = useRef(0);
  const speechVideoAbortRef = useRef(null);
  const finishPlaybackRef = useRef(null);
  const continuousRef = useRef(false);
  const busyRef = useRef(false);
  const speakingRef = useRef(false);
  const restartTimerRef = useRef(null);
  const restartListeningRef = useRef(() => {});
  const sendRef = useRef(() => {});
  const loadingRef = useRef(false);
  const micSessionRef = useRef(0);
  const fillerRef = useRef(null);
  const stopRecognitionRef = useRef(null);
  const stoppedRef = useRef(false);
  const isEmma = tenant.slug === "emma-farmacia-dimostrativa";
  const recording = useMiaRecording(isMia, (text) => sendRef.current(text), setMicError);
  const useRecording = isMia && recording.available && (!canUseSpeech || preferRecording);

  const lastAssistantMessage = [...messages].reverse().find((item) => item.role === "assistant")?.content || tenant.orderFallbackText;
  const businessHasMessages = isMia && miaMode === "business" && messages.some(({ role }) => role === "user");
  const businessDraft = businessHasMessages ? miaBusinessMessage(messages) : "";
  const whatsappMessage = isMia
    ? businessDraft || "Ciao, vorrei informazioni su AvatarOne dopo aver parlato con Mia."
    : `Ciao, vorrei ricevere informazioni da ${tenant.assistantName}. Ultima informazione: ${lastAssistantMessage}`;
  const whatsappUrl = tenant.whatsappPhone && (!isMia || miaMode === "business")
    ? `https://wa.me/${tenant.whatsappPhone}?text=${encodeURIComponent(whatsappMessage)}`
    : "";

  useEffect(() => {
    if (isMia && messageListRef.current) messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
  }, [isMia, messages, loading]);

  useEffect(() => {
    if (!timerDeadline) return;
    let interval;
    function tick() {
      const remaining = Math.max(0, Math.ceil((timerDeadline - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) {
        clearInterval(interval);
        announceTimerRef.current();
      }
    }
    interval = setInterval(tick, 250);
    tick();
    return () => clearInterval(interval);
  }, [timerDeadline]);

  function switchMiaMode(mode) {
    if (mode === miaMode || busyRef.current || loadingRef.current) return;
    setAwaitingTimerDuration(false);
    modeHistoryRef.current[miaMode] = messages;
    setMiaMode(mode);
    setMessages(modeHistoryRef.current[mode] || [miaGreeting(mode)]);
    setInput("");
  }

  useEffect(() => {
    setCanUseSpeech("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
    return () => {
      continuousRef.current = false;
      chatRequestRef.current?.abort();
      voiceRequestRef.current?.abort();
      speechSequenceRef.current += 1;
      speechVideoAbortRef.current?.abort();
      clearTimeout(restartTimerRef.current);
      try { recognitionRef.current?.abort(); } catch {}
      audioRef.current?.pause();
      finishPlaybackRef.current?.();
      releaseStopRecognition();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      delete document.documentElement.dataset.miaAvatarState;
    };
  }, []);

  useEffect(() => {
    const state = speaking ? "speaking" : loading ? "thinking" : listening ? "listening" : "idle";
    document.documentElement.dataset.miaAvatarState = state;
    window.dispatchEvent(new CustomEvent("mia-avatar-state-change", { detail: { state } }));
  }, [listening, loading, speaking]);

  useEffect(() => {
    speakingRef.current = speaking;
    if (speaking) {
      try { recognitionRef.current?.abort(); } catch {}
      setListening(false);
    } else if (!loading && !busyRef.current && continuousRef.current) {
      restartListeningRef.current();
    }
  }, [speaking, loading]);

  function releaseStopRecognition() {
    const listener = stopRecognitionRef.current;
    stopRecognitionRef.current = null;
    try { listener?.abort(); } catch {}
  }

  function stopSpeech() {
    stoppedRef.current = true;
    if (managedPlayback) {
      chatRequestRef.current?.abort();
      chatRequestRef.current = null;
      voiceRequestRef.current?.abort();
      loadingRef.current = false;
      setPreparingVoice(false);
    }
    speechSequenceRef.current += 1;
    speechActivityRef?.current?.("idle");
    speechVideoAbortRef.current?.abort();
    speechVideoAbortRef.current = null;
    try { audioRef.current?.pause(); } catch {}
    finishPlaybackRef.current?.();
    releaseStopRecognition();
    try { window.speechSynthesis?.cancel(); } catch {}
    try { fillerRef.current = null; } catch {}
    speakingRef.current = false;
    busyRef.current = false;
    setSpeaking(false);
    setLoading(false);
    // Allow Android speech recognition to release the microphone before restarting.
    setTimeout(() => restartListeningRef.current(), 550);
  }

  function listenForStop() {
    if (isEsmeralda || (!immersive && !isMia) || !continuousRef.current || stopRecognitionRef.current) return;
    // Mobile browsers can interrupt media when speech recognition reopens the input.
    if (managedPlayback && window.matchMedia("(any-pointer: coarse)").matches) return;
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return;
    const rec = new Recognition();
    stopRecognitionRef.current = rec;
    rec.lang = "it-IT";
    rec.continuous = true;
    rec.interimResults = !isMia;
    rec.onresult = (event) => {
      const spoken = Array.from(event.results || []).map((r) => r[0]?.transcript || "").join(" ").toLowerCase();
      if (isMia ? miaStop.test(spoken.trim()) : /\b(?:stop|fermati|basta)\b/i.test(spoken)) stopSpeech();
    };
    rec.onend = () => { if (stopRecognitionRef.current === rec) { stopRecognitionRef.current = null; if (!speakingRef.current) restartListeningRef.current(); } };
    try { rec.start(); } catch { stopRecognitionRef.current = null; }
  }

  function cleanSpeech(text) {
    const clean = String(text || "").replace(/\*\*|__|`|[#>~]/g, "").replace(/\s+/g, " ").trim();
    return isMia ? clean : clean.slice(0, 420);
  }

  async function prepareSpeechVideo() {
    if (!speechVideoRef?.current || speechVideoAbortRef.current) return;
    const controller = new AbortController();
    speechVideoAbortRef.current = controller;
    await speechVideoRef.current(controller.signal);
  }

  function resetSpeechVideo() {
    speechVideoAbortRef.current?.abort();
    speechVideoAbortRef.current = null;
  }

  async function speakManagedBrowser(text, sequence, onAudioStart) {
    const synth = window.speechSynthesis;
    const isCurrent = () => sequence === speechSequenceRef.current && !stoppedRef.current;
    const voice = synth.getVoices().find((item) => item.lang?.startsWith("it"));
    synth.cancel();
    try {
      for (const segment of miaSpeechSegments(text)) {
        if (!isCurrent()) return;
        const completed = await new Promise((resolve) => {
          const utterance = new SpeechSynthesisUtterance(segment);
          utterance.lang = "it-IT";
          if (voice) utterance.voice = voice;
          const finish = (ended = false) => {
            clearTimeout(startup);
            if (finishPlaybackRef.current === finish) finishPlaybackRef.current = null;
            utterance.onstart = utterance.onend = utterance.onerror = null;
            resolve(ended);
          };
          const startup = setTimeout(() => {
            if (isCurrent()) synth.cancel();
            finish();
          }, 6000);
          finishPlaybackRef.current = finish;
          utterance.onstart = () => {
            clearTimeout(startup);
            if (!isCurrent()) return finish();
            speakingRef.current = true;
            setSpeaking(true);
            speechActivityRef?.current?.("playing");
            onAudioStart();
            listenForStop();
          };
          utterance.onend = () => {
            if (isCurrent()) speechActivityRef?.current?.("waiting");
            finish(true);
          };
          utterance.onerror = () => finish();
          try { synth.speak(utterance); } catch { finish(); }
        });
        if (!completed) break;
      }
    } finally {
      if (isCurrent()) {
        releaseStopRecognition();
        speechActivityRef?.current?.("idle");
        speakingRef.current = false;
        setSpeaking(false);
        if (!chatRequestRef.current) {
          busyRef.current = false;
          restartListeningRef.current();
        }
      }
    }
  }

  async function speakWithBrowser(text, sequence = ++speechSequenceRef.current, onAudioStart = () => {}) {
    if (tenant.slug === ETHRASOL_SLUG || !("speechSynthesis" in window)) {
      resetSpeechVideo();
      return;
    }
    if (managedPlayback) {
      await speakManagedBrowser(cleanSpeech(text), sequence, onAudioStart);
      return;
    }
    if (speechVideoRef) {
      await prepareSpeechVideo();
      if (sequence !== speechSequenceRef.current || stoppedRef.current) return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanSpeech(text));
    utterance.lang = "it-IT";
    const voices = window.speechSynthesis.getVoices();
    const selected = tenant.voice === "browser-female"
      ? voices.find((item) => /elsa|isabella|female/i.test(item.name))
      : voices.find((item) => item.lang?.startsWith("it"));
    if (selected) utterance.voice = selected;
    utterance.onstart = () => {
      if (sequence !== speechSequenceRef.current || stoppedRef.current) return;
      speakingRef.current = true;
      setSpeaking(true);
      onAudioStart();
    };
    const finish = () => {
      if (speechVideoRef && sequence !== speechSequenceRef.current) return;
      resetSpeechVideo();
      speakingRef.current = false;
      setSpeaking(false);
      busyRef.current = false;
      restartListeningRef.current();
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    speakingRef.current = true;
    setSpeaking(true);
    try { window.speechSynthesis.speak(utterance); } catch { finish(); }
  }

  // Prime and reuse the same audio element from an actual user interaction on iOS Safari.
  function unlockAudio() {
    if (audioUnlockedRef.current) return;
    const audio = audioRef.current || new Audio();
    audioRef.current = audio;
    audio.setAttribute("playsinline", "");
    audio.src = "/avatar-audio-primer.wav";
    const playing = audio.play();
    if (playing?.then) playing.then(() => { audioUnlockedRef.current = true; }).catch(() => {});
  }

  function voiceText(text) {
    return cleanSpeech(text).replace(/new\s+digital\s+app/gi, isMia ? "enne di a" : "New Digital App");
  }

  async function downloadVoice(text, signal) {
    const response = await fetch("/api/speech", {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, tenantSlug: tenant.slug, provider: tenant.voice, voiceId: tenant.voiceId })
    });
    if (!response.ok) throw new Error("Voce non disponibile");
    return response.blob();
  }

  async function speak(text, onAudioStart = () => {}, preparedVoice) {
    const sequence = ++speechSequenceRef.current;
    if (stoppedRef.current) return;
    let revealed = false;
    const reveal = () => { if (!revealed && sequence === speechSequenceRef.current) { revealed = true; onAudioStart(); } };
    const clean = voiceText(text);
    if (!clean) return;
    if (tenant.voice === "browser" || String(tenant.voice).startsWith("browser")) {
      if (isMia && miaMode !== "casa" || !managedPlayback) reveal();
      await speakWithBrowser(clean, sequence, reveal);
      return;
    }
    try {
      audioRef.current?.pause();
      const voiceRequest = managedPlayback ? new AbortController() : null;
      if (voiceRequest) voiceRequestRef.current = voiceRequest;
      const blob = preparedVoice ? await preparedVoice : await downloadVoice(clean, voiceRequest?.signal);
      if (!blob) throw new Error("Voce non disponibile");
      const onset = managedPlayback ? await speechOnset(blob) : 0;
      const url = URL.createObjectURL(blob);
      if (voiceRequestRef.current === voiceRequest) voiceRequestRef.current = null;
      if (sequence !== speechSequenceRef.current || stoppedRef.current) { URL.revokeObjectURL(url); return; }
      const audio = audioRef.current || new Audio();
      audio.src = url;
      audioRef.current = audio;
      let onsetFrame;
      const beginSpeaking = () => {
        if (sequence !== speechSequenceRef.current || stoppedRef.current || audio.paused) return;
        if (audio.currentTime + 0.008 < onset) {
          onsetFrame = requestAnimationFrame(beginSpeaking);
          return;
        }
        speakingRef.current = true;
        reveal();
        setSpeaking(true);
        speechActivityRef?.current?.("playing");
        listenForStop();
      };
      audio.onplaying = () => {
        cancelAnimationFrame(onsetFrame);
        beginSpeaking();
      };
      let finishPlayback;
      const playbackDone = new Promise((resolve) => { finishPlayback = resolve; });
      if (isEmma || managedPlayback) finishPlaybackRef.current = finishPlayback;
      audio.onended = finishPlayback;
      audio.onerror = finishPlayback;
      if (managedPlayback) {
        audio.onwaiting = () => {
          cancelAnimationFrame(onsetFrame);
          speechActivityRef?.current?.("waiting");
        };
        audio.onpause = () => finishPlayback("paused");
      }
      let signal;
      try {
        if (speechVideoRef) {
          await prepareSpeechVideo();
          if (sequence !== speechSequenceRef.current || stoppedRef.current) return;
          signal = speechVideoAbortRef.current?.signal;
          signal?.addEventListener("abort", finishPlayback, { once: true });
        }
        await audio.play();
        const completion = await playbackDone;
        if (sequence === speechSequenceRef.current) {
          if (managedPlayback && (completion?.type === "error" || completion === "paused") && !audio.ended) {
            throw new Error("Playback interrupted");
          }
          speakingRef.current = false;
          setSpeaking(false);
          resetSpeechVideo();
        }
      } finally {
        cancelAnimationFrame(onsetFrame);
        if (finishPlaybackRef.current === finishPlayback) finishPlaybackRef.current = null;
        // Release the voice-stop session before Emma opens the next question's microphone.
        if ((isEmma || managedPlayback) && sequence === speechSequenceRef.current) releaseStopRecognition();
        signal?.removeEventListener("abort", finishPlayback);
        if (audio.onended === finishPlayback) {
          audio.onplaying = null;
          if (managedPlayback) audio.onwaiting = audio.onpause = null;
          audio.onended = null;
          audio.onerror = null;
        }
        if (sequence === speechSequenceRef.current) speechActivityRef?.current?.("idle");
        URL.revokeObjectURL(url);
      }
    } catch {
      if (sequence !== speechSequenceRef.current || stoppedRef.current) return;
      if (managedPlayback) {
        speakingRef.current = false;
        voiceRequestRef.current = null;
      }
      setSpeaking(false);
      if (isMia && miaMode !== "casa" || !managedPlayback) reveal();
      await speakWithBrowser(clean, sequence, reveal);
    }
  }

  function pauseMicForResponse() {
    // Invalidate callbacks from the recognition instance stopped for playback.
    micSessionRef.current += 1;
    const activeRecognition = recognitionRef.current;
    recognitionRef.current = null;
    clearTimeout(restartTimerRef.current);
    try { activeRecognition?.abort(); } catch {}
    setListening(false);
  }

  async function sayMiaCasa(text) {
    stoppedRef.current = false;
    busyRef.current = true;
    pauseMicForResponse();
    setPreparingVoice(true);
    try {
      await speak(text, () => setPreparingVoice(false));
    } finally {
      setPreparingVoice(false);
      if (!chatRequestRef.current && !speakingRef.current) {
        busyRef.current = false;
        restartListeningRef.current();
      }
    }
  }

  announceTimerRef.current = () => {
    if (!busyRef.current && !speakingRef.current && recording.phase === "idle") {
      void sayMiaCasa("Il timer è scaduto.");
    }
  };

  async function send(content) {
    const original = String(content || "").trim();
    if (isMia ? miaStop.test(original) : /^(?:giulia[ ,]*)?(?:stop|fermati|basta)[.! ]*$/i.test(original)) { stopSpeech(); setInput(""); return; }
    if (!original || loadingRef.current || (busyRef.current&&!isEsmeralda)) return;
    if(isEsmeralda&&busyRef.current)stopSpeech();
    const clean = isMia && miaWake.test(original) ? original.replace(miaWake, "").trim() || "Ciao Mia" : original;
    const requestedMode = isMia && clean.match(/^(?:(?:passa|torna) (?:in|alla) )?modalità (casa|business)[.! ]*$/i)?.[1]?.toLowerCase();
    if (requestedMode) { switchMiaMode(requestedMode); setInput(""); return; }
    unlockAudio();
    const next = [...messages, { role: "user", content: clean }];
    const timer = isMia && miaMode === "casa" ? parseMiaTimer(clean, awaitingTimerDuration) : null;
    if (timer) {
      let reply = "Quanto deve durare il timer?";
      if (timer.action === "start") {
        setAwaitingTimerDuration(false);
        setSecondsLeft(timer.seconds);
        setTimerDeadline(Date.now() + timer.seconds * 1000);
        reply = "Timer avviato.";
      } else if (timer.action === "cancel") {
        setAwaitingTimerDuration(false);
        setTimerDeadline(null);
        reply = timerDeadline || awaitingTimerDuration ? "Timer annullato." : "Non c’è un timer da annullare.";
      } else if (timer.action === "status") {
        const remaining = timerDeadline ? Math.max(0, Math.ceil((timerDeadline - Date.now()) / 1000)) : 0;
        reply = !timerDeadline ? "Non c’è un timer attivo."
          : !remaining ? "Il timer è scaduto."
          : `Mancano ${Math.floor(remaining / 60)} minuti e ${remaining % 60} secondi.`;
      } else {
        setAwaitingTimerDuration(true);
        if (timer.action === "invalid") reply = "Dimmi una durata fino a 24 ore, ad esempio cinque minuti.";
      }
      setMessages([...next, { role: "assistant", content: reply }]);
      setInput("");
      await sayMiaCasa(reply);
      return;
    }
    const controller = new AbortController();
    chatRequestRef.current = controller;
    let openingPlayback;
    let openingText = "";
    let openingSpoken = false;
    let audioStarted = false;
    const markVoice = () => {
      if (!audioStarted) {
        audioStarted = true;
        if (isMia) performance.mark("mia-first-word");
      }
      setPreparingVoice(false);
    };
    setMessages(next);
    setInput("");
    stoppedRef.current = false;
    busyRef.current = true;
    loadingRef.current = true;
    pauseMicForResponse();
    setLoading(true);
    try {
      if (isMia) performance.mark("mia-question-sent");
      const response = await fetch("/api/custom-chat", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json",...(ethrasolToken?{Authorization:`Bearer ${ethrasolToken}`}:{}) },
        body: JSON.stringify({ slug: tenant.slug, messages: next.slice(isEsmeralda?-40:-10).map(({ role, content }) => ({ role, content })), ...(isEsmeralda?{purchaseContext:purchaseRequirements(next)}:{}), ...(isMia ? { mode: miaMode } : {}), ...(managedPlayback ? { progressive: true } : {}), ...(catalogContext ? {catalogContext} : {}) })
      });
      let data;
      if (response.ok && response.body && response.headers.get("content-type")?.includes(MIA_PROGRESSIVE_TYPE)) {
        for await (const line of readTextLines(response.body)) {
          if (!line) continue;
          const event = JSON.parse(line);
          if (event.error) throw new Error(event.error);
          if (event.opening && !openingPlayback && !controller.signal.aborted) {
            openingText = event.opening;
            setPreparingVoice(true);
            openingPlayback = speak(openingText, () => { openingSpoken = true; markVoice(); });
          }
          if (event.reply) data = event;
        }
        if (!data) throw new Error("Risposta incompleta");
      } else {
        data = await response.json();
        if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
      }
      try { if (fillerRef.current) window.speechSynthesis.cancel(); } catch {}
      fillerRef.current = null;
      if (stoppedRef.current || controller.signal.aborted) return;
      if (data.presentation && onPresentation) {
        const outcome=await onPresentation(data.presentation);
        if(outcome?.reply)data.reply=outcome.reply;
      }
      const reply = data.reply || "Non ho trovato una risposta.";
      const message = { role: "assistant", content: reply, citations: data.citations, quote: data.quote };
      if (managedPlayback) {
        setMessages((current) => [...current, message]);
        setLoading(false);
        const rest = reply.startsWith(openingText) ? reply.slice(openingText.length).trim() : reply;
        const browserVoice = tenant.voice === "browser" || String(tenant.voice).startsWith("browser");
        const prepared = openingPlayback && rest && !browserVoice
          ? downloadVoice(voiceText(rest), controller.signal).catch(() => null)
          : undefined;
        if (openingPlayback) await openingPlayback;
        if (stoppedRef.current || controller.signal.aborted) return;
        const remaining = openingSpoken ? rest : reply;
        if (remaining) {
          busyRef.current = true;
          setPreparingVoice(true);
          await speak(remaining, markVoice, remaining === rest ? prepared : undefined);
        }
        setPreparingVoice(false);
      } else if(isEsmeralda){
        setMessages(current=>[...current,message]);setLoading(false);loadingRef.current=false;
        await speak(esmeraldaSpeech(reply));
      }else {
        await speak(reply, () => setMessages((current) => [...current, message]));
        setLoading(false);
      }
    } catch (error) {
      try { if (fillerRef.current) window.speechSynthesis.cancel(); } catch {}
      fillerRef.current = null;
      if (openingPlayback) await openingPlayback;
      if (stoppedRef.current || controller.signal.aborted) return;
      setPreparingVoice(false);
      const fallback = tenant.slug === ETHRASOL_SLUG && (error?.status === 401 || error?.status === 403)
        ? "La sessione ETHRASOL non è più valida. Ricarica il gestionale e accedi di nuovo se richiesto."
        : "Non riesco a rispondere in questo momento. Riprova tra poco.";
      setMessages((current) => [...current, { role: "assistant", content: fallback }]);
      await speakWithBrowser(fallback);
    } finally {
      if (chatRequestRef.current === controller) {
        chatRequestRef.current = null;
        loadingRef.current = false;
        setLoading(false);
        if (!speakingRef.current && !("speechSynthesis" in window && window.speechSynthesis.speaking)) {
          busyRef.current = false;
          restartListeningRef.current();
        }
      }
    }
  }

  sendRef.current = send;

  async function shareAvatar() {
    const url = window.location.origin + "/avatar/" + encodeURIComponent(tenant.slug);
    const data = { title: tenant.assistantName + " · AvatarOne", text: "Parla con " + tenant.assistantName, url };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(url);
      setShareNotice("Link copiato");
    } catch (error) {
      if (error?.name !== "AbortError") setShareNotice("Condividi questo link: " + url);
    }
  }

  function startRecognition() {
    if (!continuousRef.current || busyRef.current || speakingRef.current || recognitionRef.current) return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.lang = "it-IT";
    recognition.interimResults = false;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;
    const session = micSessionRef.current;
    recognition.onstart = () => { if (session !== micSessionRef.current) return; setMicError(""); setListening(true); };
    const readEsmeralda=createEsmeraldaTranscriptReader();
    recognition.onresult = (event) => {
      if (session !== micSessionRef.current) return;
      const result = event.results?.[(isEmma || isMia) ? (event.resultIndex ?? 0) : 0];
      if ((isEmma || isMia) && result?.isFinal === false) return;
      const transcript = isEsmeralda ? readEsmeralda(event) : result?.[0]?.transcript || "";
      if (isMia ? miaStop.test(transcript.trim()) : isEsmeralda ? /^(?:esmeralda[ ,]*)?(?:stop|fermati|basta)[.! ]*$/i.test(transcript.trim()) : /^(?:giulia[ ,]*)?(?:stop|fermati|basta)[.! ]*$/i.test(transcript.trim())) { stopSpeech(); return; }
      if (transcript.trim() && continuousRef.current && !busyRef.current) {
        setInput(transcript);
        sendRef.current(transcript);
      }
    };
    recognition.onerror = (event) => {
      if (session !== micSessionRef.current) return;
      setListening(false);
      if (busyRef.current || speakingRef.current || !continuousRef.current || event.error === "aborted") return;
      if(isEsmeralda){
        const failure=esmeraldaMicrophoneError(event.error);setMicError(failure.message);
        if(failure.stop){continuousRef.current=false;setMicEnabled(false);}
        return;
      }
      setMicError(event.error || "errore sconosciuto");
      if (event.error === "not-allowed" || event.error === "service-not-allowed" || (isMia && event.error === "network")) {
        continuousRef.current = false;
        setMicEnabled(false);
        if (isMia && event.error !== "not-allowed" && recording.available) {
          setPreferRecording(true);
          setMicError("Premi Parla per registrare una domanda.");
        }
      }
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      if (session !== micSessionRef.current) return;
      setListening(false);
      if (continuousRef.current && !busyRef.current && !speakingRef.current) restartListeningRef.current();
    };
    try { recognition.start(); } catch (error) {
      setMicError(error?.name || "avvio non riuscito");
      recognitionRef.current = null;
      setListening(false);
      if (continuousRef.current) restartTimerRef.current = setTimeout(() => restartListeningRef.current(), 1200);
    }
  }

  restartListeningRef.current = () => {
    clearTimeout(restartTimerRef.current);
    if (!continuousRef.current || busyRef.current || speakingRef.current) return;
    restartTimerRef.current = setTimeout(() => {
      if (recognitionRef.current) {
        restartListeningRef.current();
        return;
      }
      startRecognition();
    }, 650);
  };

  function toggleListening() {
    if (!canUseSpeech) return;
    // Unlock playback on the microphone tap, before speech recognition starts.
    unlockAudio();
    if (continuousRef.current) {
      micSessionRef.current += 1;
      continuousRef.current = false;
      setMicEnabled(false);
      clearTimeout(restartTimerRef.current);
      try { recognitionRef.current?.abort(); } catch {}
      recognitionRef.current = null;
      setListening(false);
      return;
    }
    micSessionRef.current += 1;
    continuousRef.current = true;
    setMicError("");
    setMicEnabled(true);
    startRecognition();
  }

  const canStop = speaking || (managedPlayback && (loading || preparingVoice));
  const microphoneLabel = canStop ? `Ferma ${tenant.assistantName}`
    : useRecording ? recording.phase === "recording" ? "Invia registrazione" : "Registra una domanda"
    : micEnabled ? "Disattiva ascolto continuo" : `Attiva ascolto continuo con ${tenant.assistantName}`;

  function activateMicrophone() {
    if (canStop) { stopSpeech(); return; }
    if (useRecording) { unlockAudio(); recording.toggle(); return; }
    if (isMia && !canUseSpeech) {
      setMicError(immersive ? "Microfono non disponibile. Tocca Riduci per scrivere." : "Microfono non disponibile. Puoi scrivere la domanda.");
      return;
    }
    toggleListening();
  }

  const timerTime = formatMiaTimer(secondsLeft);
  const awaitingFirstQuestion = messages.length === 1;

  function renderMiaModeSwitch(layout) {
    if (!isMia) return null;
    return <div className={`mia-mode-switch mia-mode-switch--${layout}`} role="group" aria-label="Modalità di Mia">
      {Object.entries(MIA_MODES).map(([id, mode]) => (
        <button key={id} type="button" aria-pressed={miaMode === id} disabled={loading || preparingVoice || speaking || recording.phase !== "idle"} onClick={() => switchMiaMode(id)}>{mode.label}</button>
      ))}
    </div>;
  }

  return (
    <div className="assistant-panel">
      {renderMiaModeSwitch("desktop")}
      <header className="assistant-header">
        <div className="assistant-title">
          <strong>Parla o scrivi a {tenant.assistantName}</strong>
          <span>Scegli come iniziare</span>
        </div>
        <div className="assistant-status">{micError ? `Microfono: ${micError}` : recording.phase === "transcribing" ? "Trascrivo…" : recording.phase === "recording" ? "Registro…" : speaking ? "Sta parlando" : preparingVoice ? "Prepara la voce" : loading ? "Sta pensando" : listening ? "Ti ascolta" : micEnabled ? "Ascolto continuo attivo" : "Pronta"}</div>
      </header>
      {isMia && awaitingTimerDuration && <div className="mia-timer">
        <strong role="status">Quanto deve durare il timer?</strong>
        <button type="button" onClick={() => setAwaitingTimerDuration(false)}>Annulla</button>
      </div>}
      {isMia && timerDeadline && !awaitingTimerDuration && <div className="mia-timer">
        {secondsLeft > 0 ? <span role="timer" aria-label="Tempo rimanente">Timer {timerTime}</span> : <strong role="status">Tempo scaduto</strong>}
        <button type="button" onClick={() => setTimerDeadline(null)}>{secondsLeft ? "Annulla" : "Chiudi"}</button>
      </div>}
      <CupDemoPanel tenant={tenant} messages={messages} immersive={immersive} />
      <PharmacyDemoPanel tenant={tenant} messages={messages} immersive={immersive} />
      <div className="messages" style={isEsmeralda?{minHeight:"clamp(170px,30vh,300px)",maxHeight:"45vh",overflowY:"auto"}:undefined} ref={messageListRef} aria-live="polite">
        <div className="message-list">
          {messages.map((message, index) => <div className={`message message--${message.role}`} key={`${message.role}-${index}`}>{message.content}
            {message.citations?.length > 0 && <span className="mia-answer-sources">Fonti {message.citations.map(({ url, title }) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer">{title}</a>
            ))}</span>}
          </div>)}
          {loading ? <div className="message message--assistant">Sto pensando…</div> : null}
        </div>
        <div className={`suggestions${isMia && awaitingFirstQuestion ? " mia-initial-suggestions" : ""}`}>
          {(isMia ? (awaitingFirstQuestion ? MIA_MODES[miaMode].suggestions : []) : tenant.suggestions || []).map((suggestion) => <button disabled={loading} key={suggestion} onClick={() => send(suggestion)} type="button">{suggestion}</button>)}
        </div>
      </div>
      {businessDraft && !immersive && <details className="mia-business-draft">
        <summary>Riepilogo da inviare</summary>
        <p>{businessDraft}</p>
      </details>}
      {isMia && miaMode === "business" && <a className="mia-business-quote" href="/#contatti">Richiedi preventivo</a>}
      <div className={`action-dock ${whatsappUrl ? "" : "action-dock--chat-only"}`}>
        <form className="composer" onSubmit={(event) => { event.preventDefault(); if (!isMia || recording.phase === "idle") send(input); }}>
          <button className={`icon-button ${micEnabled || recording.phase === "recording" ? "is-listening" : ""}`} disabled={(!isMia && !canUseSpeech && !canStop) || recording.phase === "starting" || recording.phase === "transcribing"} onClick={activateMicrophone} type="button" aria-label={microphoneLabel}>
            {isMia ? (
              <svg className="mia-mic-icon" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="9" y="2.5" width="6" height="12" rx="3" />
                <path d="M5.5 10.5v1a6.5 6.5 0 0 0 13 0v-1M12 18v4m-3 0h6" />
              </svg>
            ) : <span className="mic-symbol" aria-hidden="true" />}
            <span className="voice-label">{canStop || micEnabled ? "Stop" : recording.phase === "recording" ? "Invia" : "Parla"}</span>
          </button>
          <input aria-label="Messaggio" onChange={(event) => setInput(event.target.value)} placeholder={tenant.inputPlaceholder} value={input} />
          <button aria-label="Invia messaggio" className="send-button" disabled={loading || (managedPlayback && (preparingVoice || speaking || recording.phase !== "idle")) || !input.trim()} type="submit"><span aria-hidden="true">➜</span><span className="sr-only">Invia</span></button>
        </form>
        {whatsappUrl ? (
          <a aria-label={businessDraft ? "Apri WhatsApp con il riepilogo" : "Apri WhatsApp"} className="whatsapp-link" href={whatsappUrl} target="_blank" rel="noreferrer"><span className="whatsapp-icon" aria-hidden="true">W</span>WhatsApp</a>
        ) : null}
        <button type="button" onClick={shareAvatar} aria-label={"Condividi " + tenant.assistantName} title="Condividi avatar" className="avatar-share-button" style={{ width: 44, height: 44, flex: "0 0 44px", borderRadius: "50%", border: "1px solid #ffffff70", background: "#102638dd", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.3M8.7 13.3l6.6 4.3"/></svg></button>
        {shareNotice ? <span role="status" style={{ fontSize: 11, color: "white", maxWidth: 160 }}>{shareNotice}</span> : null}
      </div>
      {renderMiaModeSwitch("mobile")}
      <div className="order-bar"><span>{whatsappUrl ? "Puoi anche inviare le informazioni su WhatsApp." : "Tocca il microfono per parlare oppure scrivi un messaggio."}</span></div>
    </div>
  );
}
