import React, { useState } from "react";
import { CheckCircle2, Mic, MicOff, Volume2 } from "lucide-react";
import { LANGUAGES, TRANSLATIONS } from "../i18n/translations";
import { useVoice } from "../hooks/useVoice";
import { LanguageCode } from "../types";
import { ShramVaniMark } from "./ShramVaniMark";

interface LanguageScreenProps {
  currentLanguage: LanguageCode | null;
  offline?: boolean;
  onSelectLanguage: (code: LanguageCode, speakWelcome?: boolean) => void;
}

export const LanguageScreen: React.FC<LanguageScreenProps> = ({
  currentLanguage,
  offline = false,
  onSelectLanguage,
}) => {
  const [voiceHint, setVoiceHint] = useState<string>("");
  const [previewingCode, setPreviewingCode] = useState<LanguageCode | null>(null);

  const matchSpokenLanguage = (spoken: string): LanguageCode | null => {
    const clean = spoken.toLowerCase().trim();
    if (!clean) return null;
    for (const lang of LANGUAGES) {
      if (lang.voiceAliases.some((alias) => clean.includes(alias.toLowerCase()))) {
        return lang.code;
      }
      if (
        clean.includes(lang.englishName.toLowerCase()) ||
        clean.includes(lang.nativeName.toLowerCase())
      ) {
        return lang.code;
      }
    }
    return null;
  };

  const { isListening, isSpeaking, interimText, startListening, stopListening, speak } = useVoice({
    language: currentLanguage || "en",
    silenceTimeoutMs: 3000,
    offline,
    onTranscriptFinal: (transcript) => {
      if (!transcript) {
        setVoiceHint("Could not hear a language name. Tap any card above!");
        return;
      }
      const matched = matchSpokenLanguage(transcript);
      if (matched) {
        setVoiceHint(`Selected: ${matched}`);
        onSelectLanguage(matched, true);
      } else {
        setVoiceHint(`Heard "${transcript}" — say Hindi, Tamil, Marathi, etc., or tap a card.`);
      }
    },
    onSpeechError: (msg) => setVoiceHint(msg),
  });

  const handlePreviewVoice = (e: React.MouseEvent, code: LanguageCode) => {
    e.stopPropagation();
    setPreviewingCode(code);
    speak(TRANSLATIONS[code].welcomeGreeting, code);
  };

  const activeT = TRANSLATIONS[currentLanguage || "hi"];

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] relative overflow-hidden">
      {/* Light Clean Header */}
      <div className="shrink-0 bg-[#F8FAFC] border-b border-[#E2E8F0] px-5 pt-5 pb-3.5 text-center">
        <div className="flex justify-center mb-1.5">
          <ShramVaniMark size="md" />
        </div>
        <h1 className="text-[19px] font-extrabold tracking-tight text-[#0F172A] leading-tight">
          ShramVani
        </h1>
        <p className="text-[13px] font-bold text-[#1D4ED8] mt-0.5 leading-snug">
          अपनी भाषा चुनें <span className="text-[#CBD5E1] mx-1">/</span> Choose your language
        </p>
        <p className="text-[11px] text-[#64748B] mt-0.5 leading-snug">
          बोलकर काम, दिहाड़ी और हिसाब लिखें • {activeT.brandTagline}
        </p>
      </div>

      {/* 2-Column Language Tiles */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <div className="grid grid-cols-2 gap-2.5">
          {LANGUAGES.map((lang) => {
            const isSelected = currentLanguage === lang.code;
            const isPreviewing = isSpeaking && previewingCode === lang.code;

            return (
              <div
                key={lang.code}
                role="button"
                tabIndex={0}
                onClick={() => onSelectLanguage(lang.code, true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectLanguage(lang.code, true);
                  }
                }}
                className={`min-h-[60px] rounded-[16px] px-3 py-2.5 flex items-center justify-between text-left transition-all cursor-pointer border active:scale-[0.98] shadow-[0_2px_8px_rgba(15,23,42,0.03)] ${
                  isSelected
                    ? "border-[#1D4ED8] bg-[#EFF6FF] ring-2 ring-[#1D4ED8]/20"
                    : "border-[#E2E8F0] bg-white hover:border-[#1D4ED8]/50"
                }`}
              >
                <div className="min-w-0 pr-1 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="text-[15px] font-bold leading-snug text-[#0F172A] truncate">
                      {lang.nativeName}
                    </span>
                    {isSelected && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                    )}
                  </div>
                  <div className="text-[11px] font-medium text-[#64748B] truncate">
                    {lang.englishName}
                  </div>
                </div>

                <button
                  type="button"
                  aria-label={`Listen greeting in ${lang.englishName}`}
                  onClick={(e) => handlePreviewVoice(e, lang.code)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                    isPreviewing
                      ? "bg-[#0D9488] text-white ring-4 ring-[#0D9488]/25 animate-pulse"
                      : "bg-[#F1F5F9] hover:bg-[#EFF6FF] text-[#475569] hover:text-[#1D4ED8]"
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pinned Trust-Blue / Teal Voice Selection Bar */}
      <div className="shrink-0 bg-[#F8FAFC] border-t border-[#E2E8F0] px-4 py-3">
        {(interimText || voiceHint) && (
          <div className="mb-2 px-3 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-semibold text-center animate-slideUp">
            {interimText ? `"${interimText}"` : voiceHint}
          </div>
        )}

        <button
          type="button"
          onClick={() => (isListening ? stopListening() : startListening())}
          className={`w-full h-[50px] px-5 rounded-[14px] font-bold text-sm flex items-center justify-center gap-2.5 transition-all active:scale-[0.99] ${
            isListening
              ? "bg-[#0D9488] text-white shadow-[0_10px_24px_rgba(13,148,136,0.34)]"
              : "bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-[0_10px_24px_rgba(29,78,216,0.28)]"
          }`}
        >
          {isListening ? (
            <>
              <div className="flex items-center gap-1 h-5">
                <span className="w-1 h-3 bg-white rounded-full animate-wave1" />
                <span className="w-1 h-5 bg-white rounded-full animate-wave2" />
                <span className="w-1 h-4 bg-white rounded-full animate-wave3" />
                <span className="w-1 h-5 bg-white rounded-full animate-wave4" />
              </div>
              <span className="truncate">Listening... Say "Hindi", "Tamil", "Marathi"...</span>
              <MicOff className="w-4 h-4 shrink-0 opacity-90" />
            </>
          ) : (
            <>
              <Mic className="w-4.5 h-4.5 shrink-0" />
              <span className="truncate">{activeT.speakLanguageBtn}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
