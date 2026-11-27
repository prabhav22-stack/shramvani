import React from "react";
import { ArrowRight, Globe, Mic, QrCode, ShieldCheck } from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { LanguageCode } from "../types";
import { unlockAudioContext } from "../utils/earcons";
import { ShramVaniMark } from "./ShramVaniMark";

interface WelcomeScreenProps {
  language: LanguageCode;
  hasSavedLanguage: boolean;
  onGetStarted: () => void;
  onChangeLanguage: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  language,
  hasSavedLanguage,
  onGetStarted,
  onChangeLanguage,
}) => {
  const t = TRANSLATIONS[language];

  const handleStart = () => {
    unlockAudioContext();
    onGetStarted();
  };

  return (
    <div className="flex flex-col h-full bg-[#F7F4EE] relative overflow-hidden">
      <div className="absolute inset-0 paper-grain opacity-[0.03] pointer-events-none" />

      {/* Warm Sunrise Heritage Cover */}
      <div className="shrink-0 bg-gradient-to-br from-[#0E3A35] via-[#134741] to-[#17544D] text-[#FFFDF8] rounded-b-[32px] px-6 pt-8 pb-7 border-b-2 border-[#E2B55A]/45 shadow-md text-center relative overflow-hidden">
        <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-[#E2B55A]/40 rounded-tl-md pointer-events-none" />
        <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-[#E2B55A]/40 rounded-tr-md pointer-events-none" />
        <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-60 h-28 rounded-full bg-[radial-gradient(circle,rgba(217,78,40,0.28)_0%,transparent_70%)] pointer-events-none" />

        <div className="flex justify-center mb-3.5 relative">
          <ShramVaniMark size="lg" withSunrise />
        </div>

        <div className="text-[11px] font-bold uppercase tracking-widest text-[#FCD34D]">
          ShramVani • {t.brandTagline}
        </div>
        <h1 className="text-xl font-extrabold text-[#FFFDF8] mt-1.5 leading-snug">
          {t.welcomeTitle}
        </h1>
        <p className="text-xs text-[#CBE3E0] mt-1.5 leading-relaxed">{t.welcomeSubtitle}</p>
      </div>

      {/* 3 Crisp Visual Trust Highlights */}
      <div className="flex-1 overflow-y-auto px-5 py-6 flex flex-col justify-center gap-3 relative z-10">
        <div className="bg-white rounded-2xl border border-[#EAE3D7] p-3.5 shadow-[0_2px_8px_rgba(28,25,23,0.04)] flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#FCECE6] text-[#D94E28] flex items-center justify-center shrink-0">
            <Mic className="w-5 h-5" />
          </div>
          <span className="text-sm font-bold text-[#1C1917] leading-snug">
            {t.welcomeHighlight1}
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-[#EAE3D7] p-3.5 shadow-[0_2px_8px_rgba(28,25,23,0.04)] flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E9F7F1] text-[#0D7A52] flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <span className="text-sm font-bold text-[#1C1917] leading-snug">
            {t.welcomeHighlight2}
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-[#EAE3D7] p-3.5 shadow-[0_2px_8px_rgba(28,25,23,0.04)] flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#EEF2FC] text-[#2447A8] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <span className="text-sm font-bold text-[#1C1917] leading-snug">
            {t.welcomeHighlight3}
          </span>
        </div>
      </div>

      {/* Warm Primary CTA + Language Switch Link */}
      <div className="shrink-0 px-5 pb-6 pt-2 space-y-2.5 relative z-10">
        <button
          type="button"
          onClick={handleStart}
          className="w-full h-14 px-5 rounded-2xl bg-gradient-to-b from-[#EC5B31] via-[#D94E28] to-[#B83312] hover:from-[#F06B44] hover:to-[#C63814] text-white font-extrabold text-base flex items-center justify-center gap-2.5 shadow-[0_6px_20px_rgba(217,78,40,0.35)] transition-all active:scale-[0.99]"
        >
          <span>{t.welcomeGetStarted}</span>
          <ArrowRight className="w-5 h-5" />
        </button>

        {hasSavedLanguage && (
          <button
            type="button"
            onClick={() => {
              unlockAudioContext();
              onChangeLanguage();
            }}
            className="w-full py-2 text-xs font-bold text-[#0E3A35] hover:text-[#D94E28] flex items-center justify-center gap-1.5 transition-colors"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t.welcomeChangeLang}</span>
          </button>
        )}
      </div>
    </div>
  );
};
