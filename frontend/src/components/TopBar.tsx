import React from "react";
import { Globe, Play, Volume2, WifiOff } from "lucide-react";
import { getLanguageMeta, TRANSLATIONS } from "../i18n/translations";
import { LanguageCode } from "../types";

interface TopBarProps {
  language: LanguageCode;
  isOffline: boolean;
  offlineCount: number;
  onOpenLanguagePicker: () => void;
  onOpenDemo: () => void;
  onSpeakTabHelp: () => void;
  onToggleOffline: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  language,
  isOffline,
  offlineCount,
  onOpenLanguagePicker,
  onOpenDemo,
  onSpeakTabHelp,
  onToggleOffline,
}) => {
  const meta = getLanguageMeta(language);
  const t = TRANSLATIONS[language];

  return (
    <header className="shrink-0 z-30 bg-[#F8FAFC] border-b border-[#E2E8F0] px-4 py-3 flex items-center justify-between gap-2 no-print">
      {/* Left: Calm App Title (+ subtle offline pill only when offline/queued) */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-[18px] font-extrabold text-[#0F172A] tracking-tight truncate">
          ShramVani
        </span>
        {(isOffline || offlineCount > 0) && (
          <button
            type="button"
            onClick={onToggleOffline}
            title={t.offlineLabel}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-bold text-[#D97706] shrink-0"
          >
            <WifiOff className="w-3 h-3" />
            <span>{offlineCount > 0 ? offlineCount : t.offlineLabel}</span>
          </button>
        )}
      </div>

      {/* Right: 3 Compact Icon+Label Pills (Language, Demo, Help/Speaker) */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenLanguagePicker}
          aria-label={t.welcomeChangeLang}
          className="h-8 inline-flex items-center gap-1 px-2.5 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11.5px] font-semibold text-[#475569] transition-colors"
        >
          <Globe className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
          <span className="max-w-[58px] truncate">{meta.shortLabel}</span>
        </button>

        <button
          type="button"
          onClick={onOpenDemo}
          aria-label={t.demoLabel}
          className="h-8 inline-flex items-center gap-1 px-2.5 rounded-full bg-white hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[11.5px] font-semibold text-[#0F172A] transition-colors"
        >
          <Play className="w-3 h-3 text-[#1D4ED8] fill-[#1D4ED8] shrink-0" />
          <span>{t.demoLabel}</span>
        </button>

        <button
          type="button"
          onClick={onSpeakTabHelp}
          aria-label={t.topBarHelpBtn}
          className="h-8 inline-flex items-center gap-1 px-2.5 rounded-full bg-white hover:bg-[#F0FDFA] border border-[#E2E8F0] text-[11.5px] font-semibold text-[#0D9488] transition-colors"
        >
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span>{t.topBarHelpBtn}</span>
        </button>
      </div>
    </header>
  );
};
