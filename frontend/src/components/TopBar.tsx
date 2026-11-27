import React from "react";
import { ChevronDown, Globe, Sparkles } from "lucide-react";
import { getLanguageMeta, TRANSLATIONS } from "../i18n/translations";
import { LanguageCode } from "../types";

interface TopBarProps {
  language: LanguageCode;
  isOffline: boolean;
  offlineCount: number;
  onOpenLanguagePicker: () => void;
  onToggleOffline: () => void;
  onOpenDemo: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  language,
  isOffline,
  offlineCount,
  onOpenLanguagePicker,
  onToggleOffline,
  onOpenDemo,
}) => {
  const meta = getLanguageMeta(language);
  const t = TRANSLATIONS[language];

  return (
    <header className="shrink-0 h-14 z-30 bg-gradient-to-r from-[#0F1D36] to-[#182C50] text-white px-3 flex items-center justify-between gap-1.5 shadow-sm no-print">
      {/* Refined ShramVani Brand Mark */}
      <div className="flex items-center gap-2 min-w-0 shrink">
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0 shadow-sm ring-1 ring-white/20">
          <svg
            viewBox="0 0 28 28"
            className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-slate-950"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
          >
            <path d="M4 11v6M9 8v12M14 6h7M14 11h7M14 11c3 0 4.8 1.5 4.8 3.6 0 2.2-1.9 3.7-4.8 3.7l4.8 4.7M24 10v8" />
          </svg>
        </div>
        <div className="leading-tight min-w-0">
          <div className="font-extrabold text-[14px] sm:text-[15px] tracking-tight text-white leading-none">
            ShramVani
          </div>
          <div className="text-[10px] sm:text-[11px] font-medium text-slate-300 whitespace-nowrap mt-0.5 leading-snug">
            {t.brandTagline}
          </div>
        </div>
      </div>

      {/* 3 Well-Spaced Touch Controls (min-h 36px) */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {/* 1. Language Switcher Pill */}
        <button
          type="button"
          onClick={onOpenLanguagePicker}
          title="Change Language"
          className="min-h-[34px] flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] sm:text-xs font-semibold text-white transition-colors"
        >
          <Globe className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="max-w-[56px] sm:max-w-[68px] truncate">{meta.shortLabel}</span>
          <ChevronDown className="hidden sm:block w-3 h-3 text-white/70 shrink-0" />
        </button>

        {/* 2. Online / Offline Simulator Pill */}
        <button
          type="button"
          onClick={onToggleOffline}
          title="Toggle Online / Offline Simulator"
          className={`min-h-[34px] flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold border transition-colors ${
            isOffline
              ? "bg-amber-500/25 border-amber-400/40 text-amber-200"
              : "bg-emerald-500/20 border-emerald-400/30 text-emerald-300"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0 ${
              isOffline ? "bg-amber-400 animate-pulse" : "bg-emerald-400"
            }`}
          />
          <span>{isOffline ? t.offlineLabel : t.onlineLabel}</span>
          {offlineCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold tabular-nums">
              {offlineCount}
            </span>
          )}
        </button>

        {/* 3. Subtle Indigo Glass Demo Mode Trigger */}
        <button
          type="button"
          onClick={onOpenDemo}
          className="min-h-[34px] flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-300/30 text-indigo-100 text-[11px] sm:text-xs font-bold transition-colors"
        >
          <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-200 shrink-0" />
          <span>{t.demoLabel}</span>
        </button>
      </div>
    </header>
  );
};
