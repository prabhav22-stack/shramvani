import { useCallback, useEffect, useRef, useState } from "react";
import { getLanguageMeta } from "../i18n/translations";
import { LanguageCode } from "../types";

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
  silenceTimeoutMs?: number;
  onTranscriptFinal: (transcript: string) => void;
  onSpeechError?: (message: string) => void;
}

export function useVoice({
  language,
  silenceTimeoutMs = 3000,
  onTranscriptFinal,
  onSpeechError,
}: UseVoiceOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimText, setInterimText] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const transcriptBufferRef = useRef<string>("");
  const deliveredRef = useRef<boolean>(false);

  const isSttSupported = typeof window !== "undefined" && getSpeechRecognitionCtor() !== null;
  const isTtsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    clearSilenceTimer();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
    setIsListening(false);
  }, [clearSilenceTimer]);

  const stopSpeaking = useCallback(() => {
    if (isTtsSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [isTtsSupported]);

  const speak = useCallback(
    (text: string, overrideLang?: LanguageCode) => {
      if (!isTtsSupported || !text.trim()) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const meta = getLanguageMeta(overrideLang || language);
        utterance.lang = meta.ttsLocale;
        utterance.rate = 0.96;

        const voices = window.speechSynthesis.getVoices();
        const matchedVoice =
          voices.find((v) => v.lang.toLowerCase() === meta.ttsLocale.toLowerCase()) ||
          voices.find((v) => v.lang.toLowerCase().startsWith(meta.ttsLocale.split("-")[0].toLowerCase())) ||
          voices.find((v) => v.lang.toLowerCase().includes("in"));
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        setIsSpeaking(true);
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
      }
    },
    [isTtsSupported, language]
  );

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onSpeechError?.("Mic speech recognition unavailable in this browser. Use Type / Test Voice Input below.");
      return;
    }

    stopSpeaking();
    clearSilenceTimer();
    transcriptBufferRef.current = "";
    deliveredRef.current = false;
    setInterimText("");

    const recognition = new Ctor();
    const meta = getLanguageMeta(language);
    recognition.lang = meta.sttLocale;
    recognition.continuous = true;
    recognition.interimResults = true;

    const resetSilenceTimer = () => {
      clearSilenceTimer();
      silenceTimerRef.current = window.setTimeout(() => {
        stopListening();
      }, silenceTimeoutMs);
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
      clearSilenceTimer();
      setIsListening(false);
      if (ev?.error && ev.error !== "no-speech" && ev.error !== "aborted") {
        onSpeechError?.(`Mic error: ${ev.error}. Try Type / Test Voice Input below.`);
      }
    };

    recognition.onend = () => {
      clearSilenceTimer();
      setIsListening(false);
      const finalResult = transcriptBufferRef.current.trim();
      if (!deliveredRef.current) {
        deliveredRef.current = true;
        setInterimText("");
        if (finalResult) {
          onTranscriptFinal(finalResult);
        } else {
          onTranscriptFinal("");
        }
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
      resetSilenceTimer();
    } catch {
      setIsListening(false);
      onSpeechError?.("Could not start microphone. Please allow mic permission or type below.");
    }
  }, [clearSilenceTimer, language, onSpeechError, onTranscriptFinal, silenceTimeoutMs, stopListening, stopSpeaking]);

  useEffect(() => {
    return () => {
      clearSilenceTimer();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (isTtsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [clearSilenceTimer, isTtsSupported]);

  return {
    isListening,
    isSpeaking,
    interimText,
    isSttSupported,
    isTtsSupported,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}
