"use client";

import { useEffect, useRef, useState } from "react";
import { VOICE_EVENT, voiceTracks, type VoiceTrack } from "@/lib/voice";

type RecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getRecognition(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

function cleanName(raw: string) {
  const cleaned = raw
    .replace(/^(my name is|i am|i'm|it's|this is|call me)\s+/i, "")
    .replace(/[^a-zA-Z\s'-]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .join(" ");
  if (!cleaned || cleaned.length > 40) return null;
  if (/\b(alright|hello|hi|hey|stop|thanks|thank|okay|ok|yes|no|sure|sorry)\b/i.test(cleaned)) return null;
  return cleaned
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function scrollToTarget(target: string) {
  if (target === "#top") {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  document.querySelector(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function VoiceDock() {
  const [open, setOpen] = useState(false);
  const [supported, setSupported] = useState(true);
  const [canListen, setCanListen] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState("Voice is ready.");
  const queue = useRef<VoiceTrack[]>([]);
  const generation = useRef(0);
  const recognition = useRef<InstanceType<RecognitionCtor> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const knownName = useRef<string | null>(null);
  const playRef = useRef<(id?: string) => void>(() => {});
  const stopRef = useRef<() => void>(() => {});

  const releaseAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.onended = null;
    audio.onerror = null;
    audio.pause();
    audio.src = "";
    audioRef.current = null;
  };

  const stop = () => {
    generation.current += 1;
    queue.current = [];
    releaseAudio();
    recognition.current?.stop();
    setSpeakingId(null);
    setListening(false);
    setStatus("Voice is ready.");
  };

  const playSrc = (src: string, token: number) =>
    new Promise<boolean>((resolve) => {
      if (token !== generation.current) {
        resolve(false);
        return;
      }
      releaseAudio();
      const audio = new Audio(src);
      audio.volume = 0.78;
      audioRef.current = audio;
      const finish = (ok: boolean) => {
        if (audioRef.current === audio) audioRef.current = null;
        resolve(ok && token === generation.current);
      };
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);
      void audio.play().catch(() => finish(false));
    });

  const wait = (ms: number, token: number) =>
    new Promise<boolean>((resolve) => {
      window.setTimeout(() => resolve(token === generation.current), ms);
    });

  const listenForName = (token: number) =>
    new Promise<string | null>((resolve) => {
      const Ctor = getRecognition();
      if (!Ctor || token !== generation.current) {
        window.setTimeout(() => resolve(null), 1400);
        return;
      }
      const session = new Ctor();
      recognition.current = session;
      let settled = false;
      const finish = (name: string | null) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        if (recognition.current === session) recognition.current = null;
        resolve(token === generation.current ? name : null);
      };
      const timer = window.setTimeout(() => {
        try {
          session.stop();
        } catch {
          finish(null);
        }
      }, 6500);
      session.lang = "en-IN";
      session.interimResults = false;
      session.maxAlternatives = 1;
      session.onresult = (event) => {
        const said = event.results[0]?.[0]?.transcript ?? "";
        try {
          session.stop();
        } catch {
          /* already ending */
        }
        finish(cleanName(said));
      };
      session.onerror = () => finish(null);
      session.onend = () => {
        window.setTimeout(() => finish(null), 250);
      };
      try {
        session.start();
      } catch {
        finish(null);
      }
    });

  const greetByName = async (name: string, token: number) => {
    try {
      const response = await fetch(`/api/greet?name=${encodeURIComponent(name)}`);
      if (!response.ok || token !== generation.current) return false;
      const url = URL.createObjectURL(await response.blob());
      const played = await playSrc(url, token);
      URL.revokeObjectURL(url);
      return played;
    } catch {
      return false;
    }
  };

  const play = (id?: string) => {
    generation.current += 1;
    const token = generation.current;
    releaseAudio();
    recognition.current?.stop();
    const start = voiceTracks.findIndex((track) => track.id === (id ?? "intro"));
    queue.current = voiceTracks.slice(start < 0 ? 0 : start);
    setOpen(true);
    setSupported(true);

    const clipFailed = () => {
      if (token !== generation.current) return;
      setSupported(false);
      setSpeakingId(null);
      setListening(false);
      setStatus("The soft voice didn't play.");
    };

    const speakQueue = async () => {
      while (token === generation.current) {
        const track = queue.current.shift();
        if (!track) {
          setSpeakingId(null);
          setStatus("Voice is ready.");
          return;
        }
        setSpeakingId(track.id);
        setStatus(`Speaking ${track.label.toLowerCase()}.`);
        scrollToTarget(track.target);
        const played = await playSrc(`/voice/${track.id}.m4a`, token);
        if (!played) {
          clipFailed();
          return;
        }
        if (!(await wait(800, token))) return;
      }
    };

    const run = async () => {
      const meetsFirst = !id || id === "intro";
      if (meetsFirst) {
        setSpeakingId("intro");
        setStatus("Hello.");
        scrollToTarget("#top");
        if (!(await playSrc("/voice/hello.m4a", token))) {
          clipFailed();
          return;
        }
        if (!(await wait(450, token))) return;

        let name = knownName.current;
        if (!name) {
          setStatus("What should I call you?");
          if (!(await playSrc("/voice/ask.m4a", token))) {
            clipFailed();
            return;
          }
          if (!(await wait(250, token))) return;
          setListening(true);
          setStatus("Listening for your name.");
          name = await listenForName(token);
          setListening(false);
          if (token !== generation.current) return;
          if (name) knownName.current = name;
        }

        if (name) {
          setStatus(`Hello, ${name}.`);
          const greeted = await greetByName(name, token);
          if (token !== generation.current) return;
          if (!greeted && !(await playSrc("/voice/unnamed.m4a", token))) {
            clipFailed();
            return;
          }
        } else if (!(await playSrc("/voice/unnamed.m4a", token))) {
          clipFailed();
          return;
        }
        if (!(await wait(700, token))) return;
      }

      await speakQueue();
    };

    void run();
  };

  playRef.current = play;
  stopRef.current = stop;

  useEffect(() => {
    setCanListen(Boolean(getRecognition()));
    const onRequest = (event: Event) => {
      const id = (event as CustomEvent<{ id?: string }>).detail?.id;
      if (id === "stop") stopRef.current();
      else playRef.current(id);
    };
    window.addEventListener(VOICE_EVENT, onRequest);
    return () => {
      window.removeEventListener(VOICE_EVENT, onRequest);
      generation.current += 1;
      audioRef.current?.pause();
      recognition.current?.stop();
    };
  }, []);

  const listen = () => {
    const Ctor = getRecognition();
    if (!Ctor) {
      setStatus("Voice commands need Chrome or Safari.");
      setOpen(true);
      return;
    }
    stop();
    const session = new Ctor();
    recognition.current = session;
    session.lang = "en-IN";
    session.interimResults = false;
    session.maxAlternatives = 1;
    session.onresult = (event) => {
      const said = event.results[0]?.[0]?.transcript.toLowerCase() ?? "";
      if (/\bstop\b|\bcancel\b/.test(said)) {
        setStatus("Stopped.");
        return;
      }
      if (/\bintro|hello|start|about me\b/.test(said)) {
        setStatus(`Heard “${said}”.`);
        play("intro");
        return;
      }
      const match = voiceTracks.find(
        (track) => said.includes(track.label.toLowerCase()) || said.includes(track.id),
      );
      if (match) {
        setStatus(`Heard “${said}”.`);
        play(match.id);
        return;
      }
      setStatus(`I heard “${said}”. Try work, about, experience, or contact.`);
    };
    session.onerror = () => {
      setListening(false);
      setStatus("I couldn't hear that. Try again.");
    };
    session.onend = () => setListening(false);
    setListening(true);
    setOpen(true);
    setStatus("Listening. Say work, about, experience, or contact.");
    session.start();
  };

  return (
    <div className={`voice-dock ${speakingId ? "is-speaking" : ""} ${open ? "is-open" : ""}`}>
      <div className="voice-panel" hidden={!open}>
        <p className="voice-status" role="status" aria-live="polite">
          {status}
        </p>
        <div className="voice-bars" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="voice-tracks">
          {voiceTracks.map((track) => (
            <button
              key={track.id}
              type="button"
              className={speakingId === track.id ? "is-active" : ""}
              onClick={() => play(track.id)}
            >
              {track.label}
            </button>
          ))}
        </div>
        {!supported && <p className="voice-note">Speech playback is unavailable in this browser.</p>}
      </div>

      <div className="voice-actions">
        <button
          type="button"
          className="voice-main"
          aria-pressed={Boolean(speakingId)}
          aria-label={speakingId ? "Stop voice" : "Play voice"}
          onClick={() => (speakingId ? stop() : play("intro"))}
        >
          <span className="voice-bars voice-bars-inline" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          {speakingId ? "Stop" : "Play"}
        </button>
        <button
          type="button"
          className="voice-icon"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Close" : "Sections"}
        </button>
        {canListen && (
          <button
            type="button"
            className={`voice-icon ${listening ? "is-active" : ""}`}
            aria-pressed={listening}
            onClick={listen}
          >
            {listening ? "Hearing" : "Ask"}
          </button>
        )}
      </div>
    </div>
  );
}
