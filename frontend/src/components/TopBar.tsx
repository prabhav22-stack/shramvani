import React from "react";
import { ChevronDown, Globe, Pencil, Play } from "lucide-react";
import { getLanguageMeta, TRANSLATIONS } from "../i18n/translations";
import { LanguageCode } from "../types";
import { getGreetingByTime } from "../utils/format";

interface TopBarProps {
  language: LanguageCode;
  workerName?: string;
  isOffline: boolean;
  offlineCount: number;
  largeText: boolean;
  onOpenProfileModal: () => void;
  onOpenLanguagePicker: () => void;
  onToggleOffline: () => void;
  onToggleLargeText: () => void;
  onOpenDemo: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  language,
  workerName,
  isOffline,
  offlineCount,
  largeText,
  onOpenProfileModal,
  onOpenLanguagePicker,
  onToggleOffline,
  onToggleLargeText,
  onOpenDemo,
}) => {
  const meta = getLanguageMeta(language);
  const t = TRANSLATIONS[language];
  const greeting = getGreetingByTime(language, "");

  return (
    <header className="shrink-0 z-30 bg-[#F8FAFC] px-4 pt-3.5 pb-2 space-y-2 no-print">
      {/* Row 1: Prototype .header-top (Quiet greeting + bold title + crisp .status-badge pill) */}
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={onOpenProfileModal}
          className="text-left min-w-0 group"
        >
          <div className="text-[12.5px] font-medium text-[#475569] leading-tight truncate">
            {greeting},
          </div>
          <div className="inline-flex items-center gap-1.5 text-[19px] font-extrabold text-[#0F172A] tracking-tight leading-tight group-hover:text-[#1D4ED8] transition-colors">
            <span className="truncate">{workerName?.trim() || "ShramVani"}</span>
            <Pencil className="w-3 h-3 text-[#94A3B8] group-hover:text-[#1D4ED8] shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={onToggleOffline}
          title={`${t.onlineLabel} / ${t.offlineLabel}`}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold shadow-[0_2px_8px_rgba(15,23,42,0.04)] shrink-0 transition-colors ${
            isOffline
              ? "bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]"
              : "bg-white border-[#E2E8F0] text-[#0F172A] hover:border-[#16A34A]/50"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isOffline
                ? "bg-[#D97706] animate-pulse"
                : "bg-[#16A34A] shadow-[0_0_0_3px_rgba(22,163,74,0.16)]"
            }`}
          />
          <span>{isOffline ? t.offlineLabel : t.onlineLabel}</span>
          {offlineCount > 0 && (
            <span className="px-1.5 rounded-full bg-[#D97706] text-white text-[10px] font-extrabold tabular-nums">
              {offlineCount}
            </span>
          )}
        </button>
      </div>

      {/* Row 2: Compact Airy Utility Strip */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenLanguagePicker}
            title={t.welcomeChangeLang}
            className="h-7 flex items-center gap-1 px-2.5 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-semibold text-[#475569] transition-colors"
          >
            <Globe className="w-3 h-3 text-[#1D4ED8] shrink-0" />
            <span className="max-w-[68px] truncate">{meta.shortLabel}</span>
            <ChevronDown className="w-3 h-3 text-[#94A3B8] shrink-0" />
          </button>

          <button
            type="button"
            onClick={onToggleLargeText}
            aria-label="Toggle Large Text"
            title="A+ Large Text"
            className={`h-7 w-7 rounded-full text-[10.5px] font-extrabold border transition-colors flex items-center justify-center ${
              largeText
                ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                : "bg-white hover:bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]"
            }`}
          >
            A+
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenDemo}
          className="h-7 flex items-center gap-1 px-2.5 rounded-full bg-white hover:border-[#1D4ED8] border border-[#E2E8F0] text-[#0F172A] text-[11px] font-bold transition-colors"
        >
          <Play className="w-2.5 h-2.5 text-[#1D4ED8] fill-[#1D4ED8] shrink-0" />
          <span>{t.demoLabel}</span>
        </button>
      </div>
    </header>
  );
};
