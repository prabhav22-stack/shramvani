import React from "react";
import { ChevronDown, Globe, Play } from "lucide-react";
import { getLanguageMeta, TRANSLATIONS } from "../i18n/translations";
import { LanguageCode } from "../types";
import { ShramVaniMark } from "./ShramVaniMark";

interface TopBarProps {
  language: LanguageCode;
  isOffline: boolean;
  offlineCount: number;
  largeText: boolean;
  onOpenLanguagePicker: () => void;
  onToggleOffline: () => void;
  onToggleLargeText: () => void;
  onOpenDemo: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  language,
  isOffline,
  offlineCount,
  largeText,
  onOpenLanguagePicker,
  onToggleOffline,
  onToggleLargeText,
  onOpenDemo,
}) => {
  const meta = getLanguageMeta(language);
  const t = TRANSLATIONS[language];

  return (
    <header className="shrink-0 h-[50px] z-30 bg-gradient-to-r from-[#0E3A35] to-[#134741] border-b border-[#E2B55A]/25 text-[#FFFDF8] px-3 flex items-center justify-between gap-1.5 shadow-sm no-print">
      {/* Brand Mark */}
      <div className="flex items-center gap-2 min-w-0 shrink">
        <ShramVaniMark size="sm" />
        <div className="leading-tight min-w-0">
          <div className="font-extrabold text-[14px] tracking-tight text-[#FFFDF8] leading-none">
            ShramVani
          </div>
          <div className="text-[10px] font-medium text-[#CBE3E0] whitespace-nowrap mt-0.5 leading-none">
            {t.brandTagline}
          </div>
        </div>
      </div>

      {/* Controls: Language, Online/Offline, A+ Large Text, Demo */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenLanguagePicker}
          title={t.welcomeChangeLang}
          className="h-8 flex items-center gap-1 px-2 rounded-full bg-white/10 hover:bg-white/18 border border-[#E2B55A]/30 text-[11px] font-semibold text-[#FFFDF8] transition-colors"
        >
          <Globe className="w-3 h-3 text-[#FCD34D] shrink-0" />
          <span className="max-w-[52px] truncate">{meta.shortLabel}</span>
          <ChevronDown className="w-3 h-3 text-[#CBE3E0] shrink-0" />
        </button>

        <button
          type="button"
          onClick={onToggleOffline}
          title={`${t.onlineLabel} / ${t.offlineLabel}`}
          className={`h-8 flex items-center gap-1 px-2 rounded-full text-[11px] font-semibold border transition-colors ${
            isOffline
              ? "bg-amber-500/20 border-amber-300/40 text-amber-200"
              : "bg-emerald-500/20 border-emerald-400/35 text-emerald-200"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              isOffline ? "bg-amber-300 animate-pulse" : "bg-emerald-300"
            }`}
          />
          <span>{isOffline ? t.offlineLabel : t.onlineLabel}</span>
          {offlineCount > 0 && (
            <span className="px-1 rounded-full bg-[#FCD34D] text-[#1C1917] text-[10px] font-extrabold tabular-nums leading-4">
              {offlineCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleLargeText}
          aria-label="Toggle Large Text"
          title="A+ Large Text"
          className={`h-8 w-8 rounded-full text-[11px] font-extrabold border transition-colors flex items-center justify-center ${
            largeText
              ? "bg-[#E2B55A] text-[#1C1917] border-[#E2B55A]"
              : "bg-white/10 hover:bg-white/20 text-[#FFFDF8] border-white/15"
          }`}
        >
          A+
        </button>

        <button
          type="button"
          onClick={onOpenDemo}
          className="h-8 flex items-center gap-1 px-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[#FFFDF8] text-[11px] font-bold transition-colors"
        >
          <Play className="w-3 h-3 text-[#FCD34D] fill-[#FCD34D] shrink-0" />
          <span>{t.demoLabel}</span>
        </button>
      </div>
    </header>
  );
};
