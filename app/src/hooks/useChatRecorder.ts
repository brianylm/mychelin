"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SpeechLanguage } from "@/lib/speech-languages";
import { deleteRecording, loadRecording, storeSection, type StoredSection } from "@/lib/recording-store";

// 32 kbps speech is ~600 KB per section. Even if a browser ignores the
// bitrate (~128 kbps) a section stays under Vercel's 4.5 MB request limit.
export const SECTION_MS = 150_000;
const OVERLAP_MS = 1_500;
const BITS_PER_SECOND = 32_000;
const RETRY_DELAY_MS = 2_500;
const TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

export type EngineChoice = "default" | "gemini";

class TranscribeError extends Error {
  constructor(message: string, readonly retryable: boolean) {
    super(message);
  }
}

async function transcribe(blob: Blob, languages: SpeechLanguage[], engine: EngineChoice) {
  const type = blob.type.split(";")[0] || "audio/webm";
  const form = new FormData();
  form.set("audio", new File([blob], type.includes("mp4") ? "chat.mp4" : "chat.webm", { type }));
  form.set("languages", languages.join(","));
  if (engine !== "default") form.set("engine", engine);
  let response: Response;
  try {
    response = await fetch("/api/capture/transcribe", { method: "POST", body: form });
  } catch {
    throw new TranscribeError("No connection.", true);
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new TranscribeError(body.error || "Transcription failed.", response.status >= 500 && response.status !== 503);
  return body as { text: string; provider: string };
}

interface ActiveRecorder {
  recorder: MediaRecorder;
  stopped: Promise<void>;
}

/**
 * Records a chat as a series of overlapping sections and transcribes each in
 * the background. Audio stays on the device until discard() is called.
 */
export function useChatRecorder(owner: string) {
  const [sections, setSections] = useState<StoredSection[]>([]);
  const [languages, setLanguages] = useState<SpeechLanguage[]>([]);
  const [phase, setPhase] = useState<"loading" | "idle" | "starting" | "recording" | "stopping">("loading");
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [provider, setProvider] = useState<string | null>(null);

  const sectionsRef = useRef<StoredSection[]>([]);
  const languagesRef = useRef<SpeechLanguage[]>([]);
  const nextIndexRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);
  const activeRef = useRef<ActiveRecorder | null>(null);
  const rotateTimerRef = useRef<number | null>(null);
  const clockRef = useRef<number | null>(null);
  const meterRef = useRef<{ context: AudioContext; frame: number } | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const mountedRef = useRef(true);
  const lingeringRef = useRef<ActiveRecorder | null>(null);
  // Bumped on discard, so an upload still in flight cannot bring back
  // audio the user deleted.
  const generationRef = useRef(0);

  const put = useCallback(
    (section: StoredSection, generation: number) => {
      if (generation !== generationRef.current) return;
      const others = sectionsRef.current.filter((item) => item.index !== section.index);
      sectionsRef.current = [...others, section].sort((a, b) => a.index - b.index);
      if (mountedRef.current) setSections(sectionsRef.current);
      void storeSection(owner, languagesRef.current, section);
    },
    [owner]
  );

  const process = useCallback(
    async (section: StoredSection, engine: EngineChoice = "default") => {
      const generation = generationRef.current;
      put({ ...section, status: "working" }, generation);
      for (let attempt = 0; ; attempt += 1) {
        try {
          const result = await transcribe(section.blob, languagesRef.current, engine);
          if (mountedRef.current) setProvider(result.provider);
          put({ ...section, status: "done", text: result.text }, generation);
          return;
        } catch (err) {
          const retryable = err instanceof TranscribeError && err.retryable;
          if (attempt === 0 && retryable && mountedRef.current) {
            await new Promise((resolve) => window.setTimeout(resolve, RETRY_DELAY_MS));
            continue;
          }
          put({ ...section, status: "failed", text: "" }, generation);
          if (mountedRef.current) setError(err instanceof Error ? err.message : "Transcription failed.");
          return;
        }
      }
    },
    [put]
  );

  // Restore an unfinished recording. A section that was mid-upload when the
  // page closed comes back as failed, ready to retry.
  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;
    void loadRecording(owner).then((saved) => {
      if (cancelled) return;
      if (saved) {
        sectionsRef.current = saved.sections.map((s) => (s.status === "working" ? { ...s, status: "failed" as const } : s));
        nextIndexRef.current = Math.max(...saved.sections.map((s) => s.index)) + 1;
        languagesRef.current = saved.languages;
        setLanguages(saved.languages);
        setSections(sectionsRef.current);
        setSeconds(saved.sections.reduce((sum, s) => sum + s.seconds, 0));
      }
      setPhase("idle");
    });
    return () => {
      cancelled = true;
    };
  }, [owner]);

  const chooseLanguages = useCallback((next: SpeechLanguage[]) => {
    languagesRef.current = next;
    setLanguages(next);
  }, []);

  const beginSection = useCallback(
    (stream: MediaStream, mimeType: string): ActiveRecorder => {
      const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: BITS_PER_SECOND });
      const index = nextIndexRef.current;
      nextIndexRef.current += 1;
      const startedAt = Date.now();
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      const stopped = new Promise<void>((resolve) => {
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: mimeType });
          if (blob.size > 500) {
            const section: StoredSection = {
              index,
              status: "working",
              text: "",
              blob,
              seconds: (Date.now() - startedAt) / 1000,
            };
            void process(section);
          }
          resolve();
        };
      });
      recorder.start();
      return { recorder, stopped };
    },
    [process]
  );

  const release = useCallback(() => {
    if (rotateTimerRef.current !== null) window.clearTimeout(rotateTimerRef.current);
    if (clockRef.current !== null) window.clearInterval(clockRef.current);
    rotateTimerRef.current = null;
    clockRef.current = null;
    if (meterRef.current) {
      window.cancelAnimationFrame(meterRef.current.frame);
      void meterRef.current.context.close().catch(() => undefined);
      meterRef.current = null;
    }
    void wakeLockRef.current?.release().catch(() => undefined);
    wakeLockRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (mountedRef.current) setLevel(0);
  }, []);

  const stop = useCallback(async () => {
    const active = activeRef.current;
    if (!active) return;
    activeRef.current = null;
    if (mountedRef.current) setPhase("stopping");
    if (rotateTimerRef.current !== null) window.clearTimeout(rotateTimerRef.current);
    // Just after a section change the previous recorder is still finishing.
    const recorders = [active, lingeringRef.current].filter((r): r is ActiveRecorder => r !== null);
    lingeringRef.current = null;
    for (const { recorder } of recorders) if (recorder.state !== "inactive") recorder.stop();
    await Promise.all(recorders.map((r) => r.stopped));
    release();
    if (mountedRef.current) setPhase("idle");
  }, [release]);

  const start = useCallback(async () => {
    setError(null);
    setPhase("starting");
    try {
      const mimeType =
        typeof MediaRecorder === "undefined" ? undefined : TYPES.find((type) => MediaRecorder.isTypeSupported(type));
      if (!mimeType || !navigator.mediaDevices?.getUserMedia) {
        throw new Error("This browser can't record. Try Safari or Chrome, or write the recipe instead.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      // A phone call or a revoked permission ends the track: keep what we have.
      stream.getAudioTracks()[0]?.addEventListener("ended", () => {
        if (!activeRef.current) return;
        setError("Recording stopped because the microphone was interrupted. Tap Keep talking to carry on.");
        void stop();
      });

      const rotate = () => {
        rotateTimerRef.current = window.setTimeout(() => {
          const previous = activeRef.current;
          if (!previous) return;
          try {
            activeRef.current = beginSection(stream, mimeType);
            lingeringRef.current = previous;
            window.setTimeout(() => {
              if (previous.recorder.state !== "inactive") previous.recorder.stop();
              if (lingeringRef.current === previous) lingeringRef.current = null;
            }, OVERLAP_MS);
          } catch {
            // Browser allows one recorder at a time: swap without overlap.
            previous.recorder.stop();
            activeRef.current = beginSection(stream, mimeType);
          }
          rotate();
        }, SECTION_MS);
      };
      activeRef.current = beginSection(stream, mimeType);
      rotate();
      clockRef.current = window.setInterval(() => setSeconds((value) => value + 1), 1000);
      setPhase("recording");

      try {
        const context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 256;
        context.createMediaStreamSource(stream).connect(analyser);
        const samples = new Uint8Array(analyser.frequencyBinCount);
        const meter = { context, frame: 0 };
        meterRef.current = meter;
        const tick = () => {
          analyser.getByteTimeDomainData(samples);
          const sum = samples.reduce((total, sample) => total + ((sample - 128) / 128) ** 2, 0);
          setLevel(Math.min(1, Math.sqrt(sum / samples.length) * 8));
          meter.frame = window.requestAnimationFrame(tick);
        };
        tick();
      } catch {
        /* the level meter is decoration */
      }
      const wakeLock = (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      wakeLockRef.current = (await wakeLock?.request("screen").catch(() => null)) ?? null;
      // Stopped while the lock request was pending: do not hold the screen on.
      if (!activeRef.current) {
        void wakeLockRef.current?.release().catch(() => undefined);
        wakeLockRef.current = null;
      }
    } catch (err) {
      activeRef.current = null;
      release();
      const denied = err instanceof Error && err.name === "NotAllowedError";
      setError(
        denied
          ? "The microphone is blocked. Allow it in your browser settings, then try again."
          : err instanceof Error && err.message
            ? err.message
            : "Couldn't start recording."
      );
      setPhase("idle");
    }
  }, [beginSection, release, stop]);

  const retryFailed = useCallback(async () => {
    setError(null);
    await Promise.all(sectionsRef.current.filter((s) => s.status === "failed").map((s) => process(s)));
  }, [process]);

  const transcribeAgain = useCallback(
    async (engine: EngineChoice) => {
      setError(null);
      await Promise.all(sectionsRef.current.map((s) => process(s, engine)));
    },
    [process]
  );

  const discard = useCallback(async () => {
    generationRef.current += 1;
    await deleteRecording(owner);
    sectionsRef.current = [];
    nextIndexRef.current = 0;
    if (mountedRef.current) {
      setSections([]);
      setSeconds(0);
      setProvider(null);
      setError(null);
    }
  }, [owner]);

  // Closing mid-recording still finishes and stores the last section.
  useEffect(
    () => () => {
      mountedRef.current = false;
      void stop();
    },
    [stop]
  );

  return {
    sections, languages, chooseLanguages, phase, seconds, level, error, provider,
    start, stop, retryFailed, transcribeAgain, discard,
  };
}
