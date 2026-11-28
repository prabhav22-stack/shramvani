import React from "react";
import { ArrowRight, Globe, Mic, QrCode, ShieldCheck } from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { LanguageCode } from "../types";
import { unlockAudioContext } from "../utils/earcons";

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
    <div className="flex flex-col h-full bg-[#F8FAFC] relative overflow-hidden">
      {/* Scroll-safe top-aligned content container (never clips top heading) */}
      <div className="flex-1 overflow-y-auto px-5 pt-9 pb-4 flex flex-col justify-start items-center text-center">
        {/* Centered Royal Blue Voice Seal with Soft Breathing Halo */}
        <div className="relative w-[88px] h-[88px] flex items-center justify-center mb-4 shrink-0">
          <span className="absolute inset-0 rounded-full bg-[#1D4ED8]/14 animate-idleBreath pointer-events-none" />
          <span
            className="absolute inset-1.5 rounded-full bg-[#1D4ED8]/10 animate-idleBreath pointer-events-none"
            style={{ animationDelay: "0.45s" }}
          />
          <div className="relative z-10 w-[72px] h-[72px] rounded-full bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center shadow-[0_10px_24px_rgba(29,78,216,0.30)] border-2 border-white">
            <svg viewBox="0 0 28 28" className="w-8 h-8" fill="none" aria-hidden="true">
              <rect x="10.5" y="4" width="7" height="12" rx="3.5" fill="currentColor" />
              <path
                d="M7 13a7 7 0 0 0 14 0"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M14 20v4M10.5 24h7"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#1D4ED8]">
          ShramVani • {t.brandTagline}
        </div>
        <h1 className="text-[22px] font-extrabold text-[#0F172A] mt-1.5 leading-snug tracking-tight">
          {t.welcomeTitle}
        </h1>
        <p className="text-[13px] text-[#475569] mt-1.5 leading-relaxed max-w-[300px]">
          {t.welcomeSubtitle}
        </p>

        {/* 3 Crisp White Prompt-Chip Feature Cards */}
        <div className="w-full mt-6 space-y-2.5 text-left">
          <div className="bg-white rounded-[16px] border border-[#E2E8F0] px-3.5 py-3 shadow-[0_4px_14px_rgba(15,23,42,0.04)] flex items-center gap-3">
            <div className="w-9 h-9 rounded-[10px] bg-[#F1F5F9] text-[#1D4ED8] flex items-center justify-center shrink-0">
              <Mic className="w-4.5 h-4.5" />
            </div>
            <span className="text-[13.5px] font-semibold text-[#0F172A] leading-snug">
              {t.welcomeHighlight1}
            </span>
          </div>

          <div className="bg-white rounded-[16px] border border-[#E2E8F0] px-3.5 py-3 shadow-[0_4px_14px_rgba(15,23,42,0.04)] flex items-center gap-3">
            <div className="w-9 h-9 rounded-[10px] bg-[#F1F5F9] text-[#16A34A] flex items-center justify-center shrink-0">
              <QrCode className="w-4.5 h-4.5" />
            </div>
            <span className="text-[13.5px] font-semibold text-[#0F172A] leading-snug">
              {t.welcomeHighlight2}
            </span>
          </div>

          <div className="bg-white rounded-[16px] border border-[#E2E8F0] px-3.5 py-3 shadow-[0_4px_14px_rgba(15,23,42,0.04)] flex items-center gap-3">
            <div className="w-9 h-9 rounded-[10px] bg-[#F1F5F9] text-[#0D9488] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4.5 h-4.5" />
            </div>
            <span className="text-[13.5px] font-semibold text-[#0F172A] leading-snug">
              {t.welcomeHighlight3}
            </span>
          </div>
        </div>
      </div>

      {/* Royal Blue Primary CTA + Quiet Language Switch Link */}
      <div className="shrink-0 px-5 pb-6 pt-2 space-y-2 bg-[#F8FAFC]">
        <button
          type="button"
          onClick={handleStart}
          className="w-full h-[52px] px-5 rounded-[14px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-[15px] flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(29,78,216,0.28)] transition-all active:scale-[0.99]"
        >
          <span>{t.welcomeGetStarted}</span>
          <ArrowRight className="w-4.5 h-4.5" />
        </button>

        {hasSavedLanguage && (
          <button
            type="button"
            onClick={() => {
              unlockAudioContext();
              onChangeLanguage();
            }}
            className="w-full py-2 text-xs font-semibold text-[#475569] hover:text-[#1D4ED8] flex items-center justify-center gap-1.5 transition-colors"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t.welcomeChangeLang}</span>
          </button>
        )}
      </div>
    </div>
  );
};
