import { useCallback, useEffect, useRef, useState } from "react";
import { getLanguageMeta } from "../i18n/translations";
import { LanguageCode, VoiceGender, VoiceSpeed } from "../types";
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
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

interface UseVoiceOptions {
  language: LanguageCode;
  voiceGender?: VoiceGender;
  voiceSpeed?: VoiceSpeed;
  silenceTimeoutMs?: number;
  muted?: boolean;
  offline?: boolean;
  onTranscriptFinal: (transcript: string) => void;
  onSpeechError?: (message: string) => void;
}

export function useVoice({
  language,
  voiceGender = "female",
  voiceSpeed = "normal",
  silenceTimeoutMs = 3000,
  muted = false,
  offline = false,
  onTranscriptFinal,
  onSpeechError,
}: UseVoiceOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [lastSpokenText, setLastSpokenText] = useState("");
  const [voiceSource, setVoiceSource] = useState<string>(
    offline ? "Offline Fallback" : voiceGender === "male" ? "Neural Voice: Madhur" : "Neural Voice: Swara"
  );
  const [silenceRemainingMs, setSilenceRemainingMs] = useState(silenceTimeoutMs);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const startDelayRef = useRef<number | null>(null);
  const transcriptBufferRef = useRef<string>("");
  const hasSubmittedRef = useRef<boolean>(false);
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

  const stopListening = useCallback(() => {
    clearTimers();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  }, [clearTimers]);

  const abortListening = useCallback(() => {
    clearTimers();
    hasSubmittedRef.current = true;
    transcriptBufferRef.current = "";
    setInterimText("");
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  }, [clearTimers]);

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

  const startListening = useCallback(
    (customTimeoutMs?: number) => {
      const effectiveTimeout = customTimeoutMs ?? silenceTimeoutMs;
      unlockSpeechAudio(audioElRef.current);
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        onSpeechError?.("__MIC_UNSUPPORTED__");
        return;
      }

      // Echo guard: stop any active TTS and wait 120ms before opening mic
      stopSpeaking();
      clearTimers();
      transcriptBufferRef.current = "";
      hasSubmittedRef.current = false;
      setInterimText("");
      setSilenceRemainingMs(effectiveTimeout);
      playMicStart(muted);

      startDelayRef.current = window.setTimeout(() => {
        const recognition = new Ctor();
        const meta = getLanguageMeta(language);
        recognition.lang = meta.sttLocale;
        recognition.continuous = true;
        recognition.interimResults = true;

        const resetSilenceTimer = () => {
          if (silenceTimerRef.current !== null) window.clearTimeout(silenceTimerRef.current);
          if (countdownIntervalRef.current !== null) window.clearInterval(countdownIntervalRef.current);

          const deadline = Date.now() + effectiveTimeout;
          setSilenceRemainingMs(effectiveTimeout);

          countdownIntervalRef.current = window.setInterval(() => {
            const left = Math.max(0, deadline - Date.now());
            setSilenceRemainingMs(left);
          }, 120);

          silenceTimerRef.current = window.setTimeout(() => {
            stopListening();
          }, effectiveTimeout);
        };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let combined = "";
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0]?.transcript || "";
        }
        transcriptBufferRef.current = combined.trim();
        setInterimText(transcriptBufferRef.current);
        resetSilenceTimer();
      };

      recognition.onerror = (ev) => {
        clearTimers();
        setIsListening(false);
        if (ev?.error && ev.error !== "no-speech" && ev.error !== "aborted") {
          onSpeechError?.(`Mic error: ${ev.error}. Tap Type to enter text.`);
        }
      };

      recognition.onend = () => {
        clearTimers();
        setIsListening(false);
        playMicStop(muted);
        const finalResult = transcriptBufferRef.current.trim();
        if (!hasSubmittedRef.current) {
          hasSubmittedRef.current = true;
          setInterimText("");
          onTranscriptFinal(finalResult);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
        setIsListening(true);
        resetSilenceTimer();
      } catch {
        setIsListening(false);
        onSpeechError?.("Could not start microphone. Please allow mic permission or tap Type.");
      }
    }, 120);
  }, [
    clearTimers,
    language,
    muted,
    onSpeechError,
    onTranscriptFinal,
    silenceTimeoutMs,
    stopListening,
    stopSpeaking,
  ]);

  useEffect(() => {
    return () => {
      clearTimers();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      stopSpeaking();
    };
  }, [clearTimers, stopSpeaking]);

  return {
    isListening,
    isSpeaking,
    interimText,
    lastSpokenText,
    voiceSource,
    silenceRemainingMs,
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
