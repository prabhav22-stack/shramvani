import { useCallback, useEffect, useRef, useState } from "react";
import { getLanguageMeta } from "../i18n/translations";
import { LanguageCode, VoiceGender, VoiceSpeed } from "../types";
import { AudioCoachingHint } from "../utils/audioMeter";
import { playMicStart, playMicStop } from "../utils/earcons";
import {
  initVoicesCache,
  SpeakSessionHandle,
  speakSmart,
  unlockSpeechAudio,
} from "../utils/speech";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const INITIAL_WAIT_MS = 6000;
const POST_SPEECH_MS = 2400;
const HESITATION_MS = 3800;

const HESITATION_TRAILING_WORDS = new Set([
  "nahi",
  "nahin",
  "नहीं",
  "नही",
  "aur",
  "और",
  "sorry",
  "matlab",
  "मतलब",
  "ruko",
  "रुको",
  "minute",
  "ya",
  "या",
  "ka",
  "ke",
  "के",
  "se",
  "से",
  "par",
  "lekin",
  "but",
  "and",
  "no",
  "actually",
  "wait",
]);

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/**
 * Deduplicate overlapping prefix/word-boundary repeats often emitted by Android Chrome continuous STT.
 */
function dedupeAppendWords(existing: string, incoming: string): string {
  const cleanIn = incoming.trim();
  if (!cleanIn) return existing;
  if (!existing) return cleanIn;

  const existingLow = existing.toLowerCase();
  const inLow = cleanIn.toLowerCase();
  if (inLow === existingLow || existingLow.endsWith(" " + inLow) || existingLow === inLow) {
    return existing;
  }
  if (inLow.startsWith(existingLow)) {
    return cleanIn;
  }

  const exWords = existing.split(/\s+/);
  const inWords = cleanIn.split(/\s+/);
  const maxOverlap = Math.min(exWords.length, inWords.length);
  for (let k = maxOverlap; k >= 1; k--) {
    const tail = exWords.slice(-k).join(" ").toLowerCase();
    const head = inWords.slice(0, k).join(" ").toLowerCase();
    if (tail === head) {
      return [...exWords, ...inWords.slice(k)].join(" ").trim();
    }
  }
  return `${existing} ${cleanIn}`.trim();
}

function endsWithHesitationWord(text: string): boolean {
  const clean = text.trim().toLowerCase();
  if (!clean) return false;
  if (clean.endsWith("ek minute")) return true;
  const words = clean.replace(/[.,!?;:…]+$/g, "").split(/\s+/);
  const last = words[words.length - 1] || "";
  return HESITATION_TRAILING_WORDS.has(last);
}

export type DemoRole = "worker" | "assistant" | null;

export interface SimulateTwoWayDemoOptions {
  workerText: string;
  langCode?: LanguageCode;
  workerLanguage?: LanguageCode;
  onTranscriptProgress?: (partial: string) => void;
  onWorkerEnd: () => Promise<string | void> | string | void;
}

export interface SpeakAsyncOptions {
  language?: LanguageCode;
  voiceGender?: VoiceGender;
  urgent?: boolean;
}

interface UseVoiceOptions {
  language: LanguageCode;
  voiceGender?: VoiceGender;
  voiceSpeed?: VoiceSpeed;
  silenceTimeoutMs?: number;
  sttLocaleOptions?: string[];
  muted?: boolean;
  offline?: boolean;
  onTranscriptFinal: (transcript: string, alternatives?: string[]) => void;
  onSpeechError?: (message: string, openKeyboard?: boolean) => void;
}

export function useVoice({
  language,
  voiceGender = "female",
  voiceSpeed = "normal",
  silenceTimeoutMs = POST_SPEECH_MS,
  sttLocaleOptions,
  muted = false,
  offline = false,
  onTranscriptFinal,
  onSpeechError,
}: UseVoiceOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [confirmedText, setConfirmedText] = useState("");
  const [interimText, setInterimText] = useState("");
  const [lastSpokenText, setLastSpokenText] = useState("");
  const [voiceSource, setVoiceSource] = useState<string>(
    offline ? "Offline Fallback" : voiceGender === "male" ? "Neural Voice: Madhur" : "Neural Voice: Swara"
  );
  const [silenceRemainingMs, setSilenceRemainingMs] = useState(INITIAL_WAIT_MS);
  const [silenceTotalMs, setSilenceTotalMs] = useState(INITIAL_WAIT_MS);
  const [micLevels, setMicLevels] = useState<number[]>([0.22, 0.34, 0.45, 0.28, 0.52, 0.36, 0.26, 0.42, 0.3]);
  const [audioCoachingHint, setAudioCoachingHint] = useState<AudioCoachingHint>(null);
  const [demoRole, setDemoRole] = useState<DemoRole>(null);
  const [isDemoProcessing, setIsDemoProcessing] = useState(false);
  const [sttLocaleOverride, setSttLocaleOverride] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const startDelayRef = useRef<number | null>(null);
  const waveIntervalRef = useRef<number | null>(null);
  const lastSpeechBurstRef = useRef<number>(0);
  const switchingLocaleRef = useRef<boolean>(false);
  const demoRunIdRef = useRef<number>(0);
  const demoWaveIntervalRef = useRef<number | null>(null);
  const demoStreamIntervalRef = useRef<number | null>(null);
  const demoStreamResolveRef = useRef<(() => void) | null>(null);
  const playbackSeqRef = useRef(0);
  const confirmedBufferRef = useRef<string>("");
  const interimBufferRef = useRef<string>("");
  const alternativesRef = useRef<string[]>([]);
  const hasSubmittedRef = useRef<boolean>(false);
  const cancelledManuallyRef = useRef<boolean>(false);
  const speakSessionRef = useRef<SpeakSessionHandle | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const isSttSupported = typeof window !== "undefined" && getSpeechRecognitionCtor() !== null;
  const isTtsSupported = typeof window !== "undefined";

  useEffect(() => {
    initVoicesCache();
    if (typeof window !== "undefined" && !audioElRef.current) {
      audioElRef.current = new Audio();
    }
  }, []);

  const stopMeter = useCallback(() => {
    if (waveIntervalRef.current !== null) {
      window.clearInterval(waveIntervalRef.current);
      waveIntervalRef.current = null;
    }
    setAudioCoachingHint(null);
  }, []);

  const startReactiveWave = useCallback(() => {
    if (waveIntervalRef.current !== null) {
      window.clearInterval(waveIntervalRef.current);
    }
    waveIntervalRef.current = window.setInterval(() => {
      const energetic = Date.now() - lastSpeechBurstRef.current < 700;
      setMicLevels(
        Array.from({ length: 9 }, (_, i) => {
          if (energetic) {
            return Number((0.32 + Math.random() * 0.65).toFixed(2));
          }
          const t = Date.now() / 420 + i * 0.55;
          return Number((0.22 + 0.14 * Math.abs(Math.sin(t))).toFixed(2));
        })
      );
    }, 110);
  }, []);

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (startDelayRef.current !== null) {
      window.clearTimeout(startDelayRef.current);
      startDelayRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    if (speakSessionRef.current) {
      speakSessionRef.current.cancel();
      speakSessionRef.current = null;
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsSpeaking(false);
  }, []);

  const submitOnce = useCallback(
    (finalStr: string, alts: string[]) => {
      if (hasSubmittedRef.current) return;
      hasSubmittedRef.current = true;
      setConfirmedText("");
      setInterimText("");
      onTranscriptFinal(finalStr, alts);
    },
    [onTranscriptFinal]
  );

  const stopListening = useCallback(() => {
    clearTimers();
    stopMeter();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  }, [clearTimers, stopMeter]);

  const abortListening = useCallback(() => {
    cancelledManuallyRef.current = true;
    clearTimers();
    stopMeter();
    hasSubmittedRef.current = true;
    confirmedBufferRef.current = "";
    interimBufferRef.current = "";
    alternativesRef.current = [];
    setConfirmedText("");
    setInterimText("");
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  }, [clearTimers, stopMeter]);

  const unlockAudio = useCallback(() => {
    unlockSpeechAudio(audioElRef.current);
  }, []);

  const speak = useCallback(
    (
      text: string,
      overrideLang?: LanguageCode,
      opts?: { urgent?: boolean; onDone?: () => void; preferBrowser?: boolean }
    ) => {
      if (!text.trim()) {
        opts?.onDone?.();
        return;
      }
      unlockSpeechAudio(audioElRef.current);
      setLastSpokenText(text);
      stopSpeaking();
      if (muted) {
        setIsSpeaking(false);
        opts?.onDone?.();
        return;
      }

      speakSessionRef.current = speakSmart(text, overrideLang || language, {
        voiceGender,
        voiceSpeed,
        urgent: opts?.urgent,
        preferBrowser: opts?.preferBrowser,
        voiceWaitMs: opts?.preferBrowser ? 150 : undefined,
        muted,
        offline,
        audioElement: audioElRef.current,
        onSourceResolved: (src) => setVoiceSource(src),
        onStart: () => setIsSpeaking(true),
        onDone: () => {
          setIsSpeaking(false);
          speakSessionRef.current = null;
          opts?.onDone?.();
        },
      });
    },
    [language, muted, offline, stopSpeaking, voiceGender, voiceSpeed]
  );

  const asyncPlaybackRef = useRef<{
    seq: number;
    handle?: SpeakSessionHandle;
    resolve: () => void;
  } | null>(null);

  const cancelAsyncPlayback = useCallback(() => {
    playbackSeqRef.current += 1;
    const active = asyncPlaybackRef.current;
    asyncPlaybackRef.current = null;
    if (active) {
      active.handle?.cancel();
      active.resolve();
    }
  }, []);

  const speakAsync = useCallback(
    (text: string, options: SpeakAsyncOptions = {}) =>
      new Promise<void>((resolve) => {
        const previous = asyncPlaybackRef.current;
        if (previous) {
          asyncPlaybackRef.current = null;
          previous.handle?.cancel();
          previous.resolve();
        }
        const seq = ++playbackSeqRef.current;
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (playbackSeqRef.current === seq) {
            asyncPlaybackRef.current = null;
            setIsSpeaking(false);
          }
          resolve();
        };
        const active: {
          seq: number;
          handle?: SpeakSessionHandle;
          resolve: () => void;
        } = { seq, resolve: finish };
        asyncPlaybackRef.current = active;

        // Demo playback has a single neural voice path and never falls back to
        // the browser synthesizer, which can overlap or sound robotic.
        stopSpeaking();
        // stopSpeaking clears the shared speaking flag. Reassert it after that
        // reset so the mic shows the reply state while the demo audio is queued
        // and throughout playback, even before the media element's onStart fires.
        setIsSpeaking(true);
        const handle = speakSmart(text, options.language || language, {
          voiceGender: options.voiceGender || voiceGender,
          voiceSpeed: "normal",
          urgent: options.urgent,
          muted,
          // Demo turns attempt neural TTS even if the main UI is temporarily
          // marked offline, then use the same browser fallback as normal turns.
          offline: false,
          browserFallback: true,
          audioElement: audioElRef.current,
          onSourceResolved: setVoiceSource,
          onStart: () => {
            if (playbackSeqRef.current === seq) setIsSpeaking(true);
          },
          onDone: finish,
        });
        active.handle = handle;
        if (playbackSeqRef.current !== seq) handle.cancel();
      }),
    [language, muted, offline, speakSmart, stopSpeaking, voiceGender]
  );

  const replayLast = useCallback(() => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    if (lastSpokenText) {
      speak(lastSpokenText);
    }
  }, [isSpeaking, lastSpokenText, speak, stopSpeaking]);

  const hearingLocale = sttLocaleOverride || getLanguageMeta(language).sttLocale;

  const beginRecognitionInstance = useCallback(
    (Ctor: SpeechRecognitionCtor, customTimeoutMs?: number, overrideLocale?: string) => {
      let recognition: SpeechRecognitionLike;
      try {
        recognition = new Ctor();
      } catch {
        hasSubmittedRef.current = true;
        setIsListening(false);
        onSpeechError?.(
          language === "en"
            ? "Could not start microphone. Please allow mic permission or type below."
            : "माइक शुरू नहीं हो सका — कृपया अनुमति दें या नीचे टाइप करें।",
          true
        );
        return;
      }
      const targetLocale = overrideLocale || sttLocaleOverride || getLanguageMeta(language).sttLocale;
      recognition.lang = targetLocale;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 5;

      const scheduleSilenceWindow = (windowMs: number) => {
        if (silenceTimerRef.current !== null) window.clearTimeout(silenceTimerRef.current);
        if (countdownIntervalRef.current !== null) window.clearInterval(countdownIntervalRef.current);

        setSilenceTotalMs(windowMs);
        setSilenceRemainingMs(windowMs);
        const deadline = Date.now() + windowMs;

        countdownIntervalRef.current = window.setInterval(() => {
          const left = Math.max(0, deadline - Date.now());
          setSilenceRemainingMs(left);
        }, 100);

        silenceTimerRef.current = window.setTimeout(() => {
          stopListening();
        }, windowMs);
      };

      const priorSegments = confirmedBufferRef.current;
      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        lastSpeechBurstRef.current = Date.now();
        let finalized = "";
        let interim = "";
        const rankBuckets: string[][] = [[], [], [], [], []];

        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const topHyp = (res[0]?.transcript || "").trim();
          if (!topHyp) continue;

          if (res.isFinal) {
            finalized = dedupeAppendWords(finalized, topHyp);
            for (let a = 0; a < 5; a++) {
              const altTxt = (res[a]?.transcript || topHyp).trim();
              rankBuckets[a].push(altTxt);
            }
          } else {
            interim = interim ? `${interim} ${topHyp}` : topHyp;
          }
        }

        // Preserve any prior finalized text across locale switches within the same utterance
        const combinedFinal = finalized
          ? dedupeAppendWords(priorSegments, finalized)
          : confirmedBufferRef.current;

        // Build up to 5 full-utterance candidate hypotheses
        const uniqueAlts: string[] = [];
        for (let a = 0; a < 5; a++) {
          let built = priorSegments;
          for (const seg of rankBuckets[a]) {
            built = dedupeAppendWords(built, seg);
          }
          const full = interim ? `${built} ${interim}`.trim() : built.trim();
          if (full && !uniqueAlts.includes(full)) {
            uniqueAlts.push(full);
          }
        }

        confirmedBufferRef.current = combinedFinal;
        interimBufferRef.current = interim;
        alternativesRef.current = uniqueAlts;
        setConfirmedText(combinedFinal);
        setInterimText(interim);

        const combined = [combinedFinal, interim].filter(Boolean).join(" ").trim();
        const nextWindow =
          customTimeoutMs ??
          (endsWithHesitationWord(combined) ? HESITATION_MS : silenceTimeoutMs || POST_SPEECH_MS);
        scheduleSilenceWindow(nextWindow);
      };

      recognition.onerror = (ev) => {
        const err = ev?.error || "";
        clearTimers();
        stopMeter();
        setIsListening(false);

        if (err === "aborted") {
          return;
        }
        if (err === "no-speech") {
          hasSubmittedRef.current = true;
          onSpeechError?.(
            language === "en"
              ? "No voice heard — please speak closer to the mic."
              : "कोई आवाज़ नहीं सुनाई दी — माइक के पास बोलिए।"
          );
          return;
        }
        if (err === "not-allowed" || err === "service-not-allowed") {
          hasSubmittedRef.current = true;
          onSpeechError?.(
            language === "en"
              ? "Microphone permission denied. Allow mic in browser settings or type below."
              : "माइक की अनुमति बंद है — कृपया ब्राउज़र में Mic Allow करें या नीचे टाइप करें।",
            true
          );
          return;
        }
        if (err === "network") {
          hasSubmittedRef.current = true;
          onSpeechError?.(
            language === "en"
              ? "Voice network unavailable — type below or use +1 Day quick log."
              : "नेटवर्क की वजह से आवाज़ नहीं जा रही — नीचे टाइप करें या '+1 दिन' दबाएं।",
            true
          );
          return;
        }
        if (err === "audio-capture") {
          hasSubmittedRef.current = true;
          onSpeechError?.("Mic is busy or unavailable — please type below or tap to retry.", true);
          return;
        }

        hasSubmittedRef.current = true;
        onSpeechError?.(
          language === "en"
            ? "Could not capture voice cleanly. Try typing below."
            : "आवाज़ पकड़ने में दिक्कत आई — नीचे टाइप करें।",
          true
        );
      };

      recognition.onend = () => {
        if (recognitionRef.current === recognition) recognitionRef.current = null;
        if (switchingLocaleRef.current) {
          switchingLocaleRef.current = false;
          return;
        }
        clearTimers();
        stopMeter();
        setIsListening(false);
        playMicStop(muted);

        if (cancelledManuallyRef.current) {
          return;
        }
        // Always include both finalized and interim transcript on submit (never drop trailing interim words)
        const finalCombined = [confirmedBufferRef.current, interimBufferRef.current]
          .filter(Boolean)
          .join(" ")
          .trim();
        submitOnce(finalCombined, alternativesRef.current);
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
        setIsListening(true);
        scheduleSilenceWindow(customTimeoutMs ?? INITIAL_WAIT_MS);
        // Drive 9-bar waveform from speech activity bursts (zero getUserMedia hardware contention)
        startReactiveWave();
      } catch {
        stopMeter();
        setIsListening(false);
        onSpeechError?.(
          language === "en"
            ? "Could not start microphone. Please allow mic permission or type below."
            : "माइक शुरू नहीं हो सका — कृपया अनुमति दें या नीचे टाइप करें।",
          true
        );
      }
    },
    [
      clearTimers,
      language,
      muted,
      onSpeechError,
      silenceTimeoutMs,
      startReactiveWave,
      stopListening,
      stopMeter,
      sttLocaleOverride,
      submitOnce,
    ]
  );

  // ONLY invoked by explicit user click/hold handlers — NEVER in useEffect or TTS onDone!
  const startListening = useCallback(
    (customTimeoutMs?: number) => {
      unlockSpeechAudio(audioElRef.current);
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        onSpeechError?.("__MIC_UNSUPPORTED__", true);
        return;
      }

      // Strict 150ms Echo Guard: halt active TTS, play earcon, wait 150ms before opening mic
      stopSpeaking();
      clearTimers();
      stopMeter();
      confirmedBufferRef.current = "";
      interimBufferRef.current = "";
      alternativesRef.current = [];
      hasSubmittedRef.current = false;
      cancelledManuallyRef.current = false;
      switchingLocaleRef.current = false;
      setConfirmedText("");
      setInterimText("");
      setSilenceTotalMs(customTimeoutMs ?? INITIAL_WAIT_MS);
      setSilenceRemainingMs(customTimeoutMs ?? INITIAL_WAIT_MS);
      // Reflect the tap immediately so a second tap cancels the pending mic
      // startup instead of scheduling a second SpeechRecognition instance.
      setIsListening(true);
      playMicStart(muted);

      startDelayRef.current = window.setTimeout(() => {
        beginRecognitionInstance(Ctor, customTimeoutMs);
      }, 150);
    },
    [beginRecognitionInstance, clearTimers, muted, onSpeechError, stopMeter, stopSpeaking]
  );

  const toggleHearingLocale = useCallback(() => {
    const baseLocale = getLanguageMeta(language).sttLocale;
    const current = sttLocaleOverride || baseLocale;
    const availableLocales = sttLocaleOptions?.length
      ? Array.from(new Set(sttLocaleOptions))
      : ["hi-IN", "en-IN"];
    const currentIndex = availableLocales.indexOf(current);
    const next = availableLocales[(currentIndex + 1) % availableLocales.length];
    setSttLocaleOverride(next);

    if (isListening && recognitionRef.current) {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) return;
      switchingLocaleRef.current = true;
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      window.setTimeout(() => {
        beginRecognitionInstance(Ctor, undefined, next);
      }, 100);
    }
  }, [beginRecognitionInstance, isListening, language, sttLocaleOptions, sttLocaleOverride]);

  const stopDemo = useCallback(() => {
    demoRunIdRef.current += 1;
    cancelAsyncPlayback();
    demoStreamResolveRef.current?.();
    demoStreamResolveRef.current = null;
    if (demoWaveIntervalRef.current !== null) {
      window.clearInterval(demoWaveIntervalRef.current);
      demoWaveIntervalRef.current = null;
    }
    if (demoStreamIntervalRef.current !== null) {
      window.clearInterval(demoStreamIntervalRef.current);
      demoStreamIntervalRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.removeAttribute("src");
        audioElRef.current.load();
      } catch {
        // ignore
      }
    }
    stopSpeaking();
    setDemoRole(null);
    setIsDemoProcessing(false);
    setIsListening(false);
    setIsSpeaking(false);
    setConfirmedText("");
    setInterimText("");
  }, [cancelAsyncPlayback, stopSpeaking]);

  const simulateTwoWayDemo = useCallback(
    async ({
      workerText,
      langCode,
      workerLanguage,
      onTranscriptProgress,
      onWorkerEnd,
    }: SimulateTwoWayDemoOptions) => {
      stopListening();
      stopDemo();
      unlockSpeechAudio(audioElRef.current);

      const runId = demoRunIdRef.current;
      const lang = langCode || language;
      const words = workerText.trim().split(/\s+/).filter(Boolean);
      const estDurationMs = Math.max(1500, Math.min(4800, words.length * 240));

      // 1. Worker Turn (role: 'worker')
      setDemoRole("worker");
      setIsListening(true);
      setIsSpeaking(false);
      setConfirmedText("");
      setInterimText("");
      setSilenceTotalMs(estDurationMs);
      setSilenceRemainingMs(estDurationMs);

      demoWaveIntervalRef.current = window.setInterval(() => {
        if (demoRunIdRef.current !== runId) return;
        setMicLevels(
          Array.from({ length: 9 }, () => Number((0.25 + Math.random() * 0.7).toFixed(2)))
        );
      }, 90);

      let wordIdx = 0;
      const stepMs = Math.max(75, Math.floor(estDurationMs / Math.max(1, words.length)));
      let streamSettled = false;
      let finishStream = () => {};
      const streamDone = new Promise<void>((resolve) => {
        finishStream = () => {
          if (streamSettled) return;
          streamSettled = true;
          if (demoStreamIntervalRef.current !== null) {
            window.clearInterval(demoStreamIntervalRef.current);
            demoStreamIntervalRef.current = null;
          }
          if (demoStreamResolveRef.current === finishStream) {
            demoStreamResolveRef.current = null;
          }
          resolve();
        };
        demoStreamResolveRef.current = finishStream;
      });
      demoStreamIntervalRef.current = window.setInterval(() => {
        if (demoRunIdRef.current !== runId) return;
        wordIdx = Math.min(words.length, wordIdx + 1);
        const partial = words.slice(0, wordIdx).join(" ");
        setInterimText(partial);
        onTranscriptProgress?.(partial);
        setSilenceRemainingMs(Math.max(0, estDurationMs - wordIdx * stepMs));
        if (wordIdx >= words.length) finishStream();
      }, stepMs);

      await Promise.all([
        speakAsync(workerText, { language: workerLanguage || lang, voiceGender: "male" }),
        streamDone,
      ]);

      if (demoWaveIntervalRef.current !== null) {
        window.clearInterval(demoWaveIntervalRef.current);
        demoWaveIntervalRef.current = null;
      }
      if (demoStreamIntervalRef.current !== null) {
        window.clearInterval(demoStreamIntervalRef.current);
        demoStreamIntervalRef.current = null;
      }

      if (demoRunIdRef.current !== runId) return;

      // Give the worker's final syllable room to land before ShramVani replies.
      await new Promise<void>((resolve) => window.setTimeout(resolve, 280));
      if (demoRunIdRef.current !== runId) return;

      // Ensure full worker text was shown before transition
      setInterimText(workerText);
      onTranscriptProgress?.(workerText);

      // 2. Processing Turn (500ms + real backend API call)
      setIsListening(false);
      setDemoRole(null);
      setIsDemoProcessing(true);
      await new Promise<void>((r) => window.setTimeout(r, 500));
      if (demoRunIdRef.current !== runId) return;

      let replyText: string | void = "";
      try {
        replyText = await onWorkerEnd();
      } finally {
        if (demoRunIdRef.current === runId) {
          setIsDemoProcessing(false);
        }
      }

      if (demoRunIdRef.current !== runId) return;
      setConfirmedText("");
      setInterimText("");

      // 3. App Reply Turn (role: 'assistant')
      const finalReply = typeof replyText === "string" ? replyText.trim() : "";
      if (finalReply) {
        setDemoRole("assistant");
        setIsSpeaking(true);
        setLastSpokenText(finalReply);
        await speakAsync(finalReply, { language: lang, voiceGender });
      }

      if (demoRunIdRef.current === runId) {
        setDemoRole(null);
        setIsSpeaking(false);
      }
    },
    [language, speakAsync, stopDemo, stopListening, voiceGender]
  );

  useEffect(() => {
    return () => {
      demoRunIdRef.current += 1;
      if (demoWaveIntervalRef.current !== null) window.clearInterval(demoWaveIntervalRef.current);
      if (demoStreamIntervalRef.current !== null) window.clearInterval(demoStreamIntervalRef.current);
      demoStreamResolveRef.current?.();
      demoStreamResolveRef.current = null;
      clearTimers();
      stopMeter();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      stopSpeaking();
      cancelAsyncPlayback();
    };
  }, [cancelAsyncPlayback, clearTimers, stopMeter, stopSpeaking]);

  return {
    isListening,
    isSpeaking,
    confirmedText,
    interimText,
    lastSpokenText,
    voiceSource,
    silenceRemainingMs,
    silenceTotalMs,
    micLevels,
    audioCoachingHint,
    demoRole,
    isDemoProcessing,
    hearingLocale,
    isSttSupported,
    isTtsSupported,
    startListening,
    stopListening,
    abortListening,
    toggleHearingLocale,
    unlockAudio,
    speak,
    speakAsync,
    stopSpeaking,
    replayLast,
    simulateTwoWayDemo,
    stopDemo,
  };
}
