import { useCallback, useEffect, useRef, useState } from "react";
import { getLanguageMeta } from "../i18n/translations";
import { LanguageCode, VoiceGender, VoiceSpeed } from "../types";
import { AudioCoachingHint, AudioMeterHandle, startAudioMeter } from "../utils/audioMeter";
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

const INITIAL_WAIT_MS = 5500;
const POST_SPEECH_MS = 2600;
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
  "par",
  "lekin",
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

interface UseVoiceOptions {
  language: LanguageCode;
  voiceGender?: VoiceGender;
  voiceSpeed?: VoiceSpeed;
  silenceTimeoutMs?: number;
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

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const meterRef = useRef<AudioMeterHandle | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const startDelayRef = useRef<number | null>(null);
  const confirmedBufferRef = useRef<string>("");
  const interimBufferRef = useRef<string>("");
  const alternativesRef = useRef<string[]>([]);
  const hasSubmittedRef = useRef<boolean>(false);
  const cancelledManuallyRef = useRef<boolean>(false);
  const captureRetriedRef = useRef<boolean>(false);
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
    if (meterRef.current) {
      meterRef.current.stop();
      meterRef.current = null;
    }
    setAudioCoachingHint(null);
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
      opts?: { urgent?: boolean; onDone?: () => void }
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

  const replayLast = useCallback(() => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    if (lastSpokenText) {
      speak(lastSpokenText);
    }
  }, [isSpeaking, lastSpokenText, speak, stopSpeaking]);

  const beginRecognitionInstance = useCallback(
    (Ctor: SpeechRecognitionCtor, customTimeoutMs?: number) => {
      const recognition = new Ctor();
      const meta = getLanguageMeta(language);
      recognition.lang = meta.sttLocale;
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

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalized = "";
        let interim = "";
        const rankBuckets: string[][] = [[], [], [], [], []];

        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const topHyp = (res[0]?.transcript || "").trim();
          if (!topHyp) continue;

          if (res.isFinal) {
            finalized = dedupeAppendWords(finalized, topHyp);
            for (let a = 0; a < Math.min(5, res.length || 1); a++) {
              const altTxt = (res[a]?.transcript || topHyp).trim();
              rankBuckets[a].push(altTxt);
            }
          } else {
            interim = interim ? `${interim} ${topHyp}` : topHyp;
          }
        }

        // Build up to 5 full-utterance candidate hypotheses
        const uniqueAlts: string[] = [];
        for (let a = 0; a < 5; a++) {
          let built = "";
          for (const seg of rankBuckets[a]) {
            built = dedupeAppendWords(built, seg);
          }
          const full = interim ? `${built} ${interim}`.trim() : built.trim();
          if (full && !uniqueAlts.includes(full)) {
            uniqueAlts.push(full);
          }
        }

        confirmedBufferRef.current = finalized;
        interimBufferRef.current = interim;
        alternativesRef.current = uniqueAlts;
        setConfirmedText(finalized);
        setInterimText(interim);

        const combined = `${finalized} ${interim}`.trim();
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
        if (err === "audio-capture" && !captureRetriedRef.current) {
          captureRetriedRef.current = true;
          window.setTimeout(() => {
            try {
              recognition.start();
              setIsListening(true);
              scheduleSilenceWindow(customTimeoutMs ?? INITIAL_WAIT_MS);
            } catch {
              hasSubmittedRef.current = true;
              onSpeechError?.("Mic busy — please type below or retry.", true);
            }
          }, 160);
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
        clearTimers();
        stopMeter();
        setIsListening(false);
        playMicStop(muted);

        if (cancelledManuallyRef.current) {
          return;
        }
        // Mobile Chrome unexpected onend recovery: submit accumulated finalized + interim cleanly once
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

        // Start non-blocking AudioContext live waveform AFTER SpeechRecognition starts
        meterRef.current = startAudioMeter({
          onLevels: (bars) => setMicLevels(bars),
          onCoachingHint: (hint) => setAudioCoachingHint(hint),
          hasSpeechStarted: () =>
            Boolean(confirmedBufferRef.current.trim() || interimBufferRef.current.trim()),
        });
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
      stopListening,
      stopMeter,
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

      // Strict 140ms Echo Guard: halt active TTS, play earcon, wait 140ms before opening mic
      stopSpeaking();
      clearTimers();
      stopMeter();
      confirmedBufferRef.current = "";
      interimBufferRef.current = "";
      alternativesRef.current = [];
      hasSubmittedRef.current = false;
      cancelledManuallyRef.current = false;
      captureRetriedRef.current = false;
      setConfirmedText("");
      setInterimText("");
      setSilenceTotalMs(customTimeoutMs ?? INITIAL_WAIT_MS);
      setSilenceRemainingMs(customTimeoutMs ?? INITIAL_WAIT_MS);
      playMicStart(muted);

      startDelayRef.current = window.setTimeout(() => {
        beginRecognitionInstance(Ctor, customTimeoutMs);
      }, 140);
    },
    [beginRecognitionInstance, clearTimers, muted, onSpeechError, stopMeter, stopSpeaking]
  );

  useEffect(() => {
    return () => {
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
    };
  }, [clearTimers, stopMeter, stopSpeaking]);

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
    isSttSupported,
    isTtsSupported,
    startListening,
    stopListening,
    abortListening,
    unlockAudio,
    speak,
    stopSpeaking,
    replayLast,
  };
}
