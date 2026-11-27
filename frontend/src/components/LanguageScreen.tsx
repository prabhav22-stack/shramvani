import React, { useState } from "react";
import { CheckCircle2, Mic, MicOff, Volume2 } from "lucide-react";
import { LANGUAGES, TRANSLATIONS } from "../i18n/translations";
import { useVoice } from "../hooks/useVoice";
import { LanguageCode } from "../types";

interface LanguageScreenProps {
  currentLanguage: LanguageCode | null;
  onSelectLanguage: (code: LanguageCode, speakWelcome?: boolean) => void;
}

export const LanguageScreen: React.FC<LanguageScreenProps> = ({
  currentLanguage,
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
    <div className="flex flex-col h-full bg-[#F6F4EF] overflow-hidden">
      {/* Royal Navy Hero Header */}
      <div className="shrink-0 bg-gradient-to-br from-[#0F1D36] via-[#152847] to-[#1E3A68] text-white rounded-b-[28px] px-5 pt-6 pb-5 shadow-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 shadow-lg shadow-orange-500/30 mb-3">
          {/* Custom Soundwave + Rupee Emblem */}
          <svg
            viewBox="0 0 32 32"
            className="w-8 h-8 text-white"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          >
            <path d="M5 13v6M10 9v14M16 7h7M16 12h7M16 12c3.5 0 5.5 1.8 5.5 4.2 0 2.6-2.2 4.3-5.5 4.3l5.5 5.5M27 12v8" />
          </svg>
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight text-white">ShramVani</h1>
        <p className="text-base font-bold text-amber-300 mt-1 leading-relaxed">
          अपनी भाषा चुनें <span className="text-white/50 mx-1">/</span> Choose your language
        </p>
        <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
          बोलकर काम, दिहाड़ी और हिसाब लिखें • Voice-first work & wage companion
        </p>
      </div>

      {/* Scrollable 2-Column Pan-Indian Language Grid */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="grid grid-cols-2 gap-3">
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
                className={`min-h-[72px] rounded-2xl p-3 bg-white flex items-start justify-between text-left transition-all cursor-pointer border-2 active:scale-[0.98] shadow-[0_2px_10px_rgba(15,23,42,0.05)] ${
                  isSelected
                    ? "border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-200"
                    : "border-stone-200/90 hover:border-orange-300"
                }`}
              >
                <div className="min-w-0 pr-1.5 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-lg font-bold leading-relaxed text-slate-900 truncate">
                      {lang.nativeName}
                    </span>
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                  <div className="text-xs font-medium text-slate-500 truncate">
                    {lang.englishName}
                  </div>
                </div>

                <button
                  type="button"
                  aria-label={`Listen greeting in ${lang.englishName}`}
                  onClick={(e) => handlePreviewVoice(e, lang.code)}
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all ${
                    isPreviewing
                      ? "bg-orange-500 text-white ring-4 ring-orange-200 animate-pulse"
                      : "bg-stone-100 hover:bg-orange-100 text-slate-700 hover:text-orange-600"
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pinned Bottom Voice Selection Bar */}
      <div className="shrink-0 bg-white/95 backdrop-blur-md border-t border-stone-200 px-4 py-3.5 shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
        {(interimText || voiceHint) && (
          <div className="mb-2.5 px-3 py-2 rounded-xl bg-slate-900 text-amber-200 text-xs font-semibold text-center animate-slideUp">
            {interimText ? `"${interimText}"` : voiceHint}
          </div>
        )}

        <button
          type="button"
          onClick={() => (isListening ? stopListening() : startListening())}
          className={`w-full h-14 px-5 rounded-2xl font-bold text-sm flex items-center justify-center gap-3 transition-all shadow-lg active:scale-[0.99] ${
            isListening
              ? "bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-rose-500/25"
              : "bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-400 hover:to-amber-500 text-white shadow-orange-500/25"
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
