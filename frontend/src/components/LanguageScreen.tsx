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
    <div className="flex flex-col h-full bg-[#F7F4EE] relative overflow-hidden">
      <div className="absolute inset-0 paper-grain opacity-[0.03] pointer-events-none" />

      {/* Heritage Teal Bahi-Khata Cover */}
      <div className="shrink-0 bg-gradient-to-br from-[#0E3A35] via-[#134741] to-[#17544D] text-[#FFFDF8] rounded-b-[24px] px-5 pt-4 pb-3.5 shadow-md border-b-2 border-[#E2B55A]/45 text-center relative overflow-hidden">
        <div className="absolute top-2.5 left-2.5 w-4 h-4 border-t-2 border-l-2 border-[#E2B55A]/40 rounded-tl-md pointer-events-none" />
        <div className="absolute top-2.5 right-2.5 w-4 h-4 border-t-2 border-r-2 border-[#E2B55A]/40 rounded-tr-md pointer-events-none" />

        <div className="flex justify-center mb-1.5">
          <ShramVaniMark size="md" />
        </div>

        <h1 className="text-xl font-extrabold tracking-tight text-[#FFFDF8] leading-tight">
          ShramVani
        </h1>
        <p className="text-sm font-bold text-[#FCD34D] mt-0.5 leading-snug">
          अपनी भाषा चुनें <span className="text-white/40 mx-1">/</span> Choose your language
        </p>
        <p className="text-[11px] text-[#CBE3E0] mt-0.5 leading-snug">
          बोलकर काम, दिहाड़ी और हिसाब लिखें • Digital Bahi-Khata
        </p>
      </div>

      {/* 2-Column Language Tiles */}
      <div className="flex-1 overflow-y-auto px-3.5 py-2.5 relative z-10">
        <div className="grid grid-cols-2 gap-2">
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
                className={`min-h-[58px] rounded-2xl px-2.5 py-2 bg-white flex items-center justify-between text-left transition-all cursor-pointer border-2 active:scale-[0.98] shadow-[0_2px_8px_rgba(28,25,23,0.04)] ${
                  isSelected
                    ? "border-[#0D7A52] bg-[#E9F7F1]/50 ring-2 ring-[#B7E4D1]"
                    : "border-[#EAE3D7] hover:border-[#D94E28]/60"
                }`}
              >
                <div className="min-w-0 pr-1 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="text-base font-bold leading-snug text-[#1C1917] truncate">
                      {lang.nativeName}
                    </span>
                    {isSelected && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#0D7A52] shrink-0" />
                    )}
                  </div>
                  <div className="text-[10.5px] font-medium text-[#78716C] truncate">
                    {lang.englishName}
                  </div>
                </div>

                <button
                  type="button"
                  aria-label={`Listen greeting in ${lang.englishName}`}
                  onClick={(e) => handlePreviewVoice(e, lang.code)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                    isPreviewing
                      ? "bg-[#D94E28] text-white ring-4 ring-[#F5C2B4] animate-pulse"
                      : "bg-[#F7F4EE] hover:bg-[#FCECE6] text-[#44403C] hover:text-[#D94E28] border border-[#EAE3D7]"
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pinned Terracotta Voice Selection Bar */}
      <div className="shrink-0 bg-[#F7F4EE]/95 backdrop-blur-md border-t border-[#EAE3D7] px-4 py-3 relative z-10">
        {(interimText || voiceHint) && (
          <div className="mb-2 px-3 py-2 rounded-xl bg-[#0E3A35] text-[#FCD34D] text-xs font-semibold text-center animate-slideUp">
            {interimText ? `"${interimText}"` : voiceHint}
          </div>
        )}

        <button
          type="button"
          onClick={() => (isListening ? stopListening() : startListening())}
          className={`w-full h-[52px] px-5 rounded-2xl font-bold text-sm flex items-center justify-center gap-3 transition-all shadow-lg active:scale-[0.99] ${
            isListening
              ? "bg-gradient-to-b from-[#DC2626] to-[#991B1B] text-white shadow-rose-900/25"
              : "bg-gradient-to-b from-[#EC5B31] via-[#D94E28] to-[#B83312] text-white shadow-[0_6px_18px_rgba(217,78,40,0.32)]"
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
              <Mic className="w-5 h-5 shrink-0" />
              <span className="truncate">{activeT.speakLanguageBtn}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
