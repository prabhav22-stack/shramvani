import React, { useState } from "react";
import {
  BookOpen,
  Keyboard,
  Loader2,
  Mic,
  Send,
  ShieldCheck,
  Square,
  Volume2,
  Wallet,
  X,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { LanguageCode, MicState, TabId } from "../types";

interface MicDockProps {
  language: LanguageCode;
  activeTab: TabId;
  micState: MicState;
  interimText: string;
  pendingDuesCount: number;
  hasScamAlert: boolean;
  onSelectTab: (tab: TabId) => void;
  onMicTap: () => void;
  onSubmitTypedTranscript: (text: string) => void;
}

export const MicDock: React.FC<MicDockProps> = ({
  language,
  activeTab,
  micState,
  interimText,
  pendingDuesCount,
  hasScamAlert,
  onSelectTab,
  onMicTap,
  onSubmitTypedTranscript,
}) => {
  const t = TRANSLATIONS[language];
  const [showTypeBar, setShowTypeBar] = useState(false);
  const [typedText, setTypedText] = useState("");

  const handleSendTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedText.trim()) return;
    onSubmitTypedTranscript(typedText.trim());
    setTypedText("");
    setShowTypeBar(false);
  };

  const stateLabel =
    micState === "listening"
      ? t.micListening
      : micState === "processing"
      ? t.micProcessing
      : micState === "speaking"
      ? t.micSpeaking
      : t.micIdle;

  return (
    <div className="shrink-0 z-30 bg-white no-print">
      {/* LAYER 1: Collapsible Keyboard / Test Voice Input Drawer */}
      {showTypeBar && (
        <form
          onSubmit={handleSendTyped}
          className="bg-white border-t border-stone-200 px-3 py-2.5 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] flex items-center gap-2 animate-slideUp"
        >
          <input
            type="text"
            autoFocus
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder={t.typeFallbackPlaceholder}
            className="flex-1 text-sm px-3 py-2.5 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-400 text-slate-900"
          />
          {typedText && (
            <button
              type="button"
              aria-label="Clear text"
              onClick={() => setTypedText("")}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-stone-100"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            disabled={!typedText.trim()}
            aria-label="Send voice command"
            className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-stone-300 text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* LAYER 2: Active Voice Status Pill (only shown during active states) */}
      {micState !== "idle" && (
        <div className="px-3 py-2 border-t border-stone-100 bg-stone-50/90 animate-slideUp">
          {micState === "listening" && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex items-center gap-0.5 h-5 shrink-0">
                  <span className="w-1 h-2.5 bg-rose-600 rounded-full animate-wave1" />
                  <span className="w-1 h-4 bg-rose-600 rounded-full animate-wave2" />
                  <span className="w-1 h-5 bg-rose-600 rounded-full animate-wave3" />
                  <span className="w-1 h-3.5 bg-rose-600 rounded-full animate-wave4" />
                  <span className="w-1 h-4 bg-rose-600 rounded-full animate-wave5" />
                </div>
                <span className="text-xs font-bold text-rose-900 truncate leading-relaxed">
                  {interimText ? `"${interimText}"` : t.micListening}
                </span>
              </div>
              <span className="text-[10px] font-bold text-rose-600 shrink-0 uppercase">3s</span>
            </div>
          )}

          {micState === "processing" && (
            <div className="rounded-2xl bg-indigo-50 border border-indigo-200 px-3.5 py-2 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
              <span className="text-xs font-bold text-indigo-900 leading-relaxed">
                {t.micProcessing}
              </span>
            </div>
          )}

          {micState === "speaking" && (
            <button
              type="button"
              onClick={onMicTap}
              className="w-full rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-emerald-700 animate-pulse" />
                <span className="text-xs font-bold text-emerald-900 leading-relaxed">
                  {t.micSpeaking}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-200/70 text-emerald-900 text-[10px] font-bold">
                {t.micStopHint}
              </span>
            </button>
          )}
        </div>
      )}

      {/* LAYER 3: Dedicated 3-Zone Voice Action Strip (ZERO overlaps) */}
      <div className="bg-white/95 backdrop-blur-md border-t border-stone-200/80 px-4 py-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {/* Left Zone: Keyboard Fallback Toggle */}
        <div className="flex items-center justify-start">
          <button
            type="button"
            onClick={() => setShowTypeBar((v) => !v)}
            aria-label={t.typeFallbackToggle}
            className={`h-11 px-3 rounded-full flex items-center gap-1.5 border transition-colors ${
              showTypeBar
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-stone-100 hover:bg-stone-200 text-slate-700 border-stone-200"
            }`}
          >
            <Keyboard className="w-4 h-4 shrink-0" />
            <span className="text-[11px] font-bold">{t.micTypeShort}</span>
          </button>
        </div>

        {/* Center Zone: 68px Circular Mic Orb */}
        <div className="relative flex items-center justify-center">
          {micState === "idle" && (
            <span className="absolute inset-0 rounded-full bg-orange-400/35 animate-micBreathe pointer-events-none" />
          )}
          {micState === "listening" && (
            <span className="absolute inset-0 rounded-full bg-rose-500/40 animate-pulseRing pointer-events-none" />
          )}
          <button
            type="button"
            onClick={onMicTap}
            aria-label={stateLabel}
            className={`relative w-[68px] h-[68px] rounded-full flex items-center justify-center shadow-lg border-[3px] border-white transition-all active:scale-95 ${
              micState === "listening"
                ? "bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-rose-500/30"
                : micState === "processing"
                ? "bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-indigo-500/30"
                : micState === "speaking"
                ? "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/30"
                : "bg-gradient-to-br from-orange-500 to-amber-600 hover:from-orange-400 hover:to-amber-500 text-white shadow-orange-500/35"
            }`}
          >
            {micState === "idle" && <Mic className="w-7 h-7" />}
            {micState === "listening" && (
              <div className="flex items-center gap-1 h-6">
                <span className="w-1 h-3 bg-white rounded-full animate-wave1" />
                <span className="w-1 h-5 bg-white rounded-full animate-wave2" />
                <span className="w-1 h-6 bg-white rounded-full animate-wave3" />
                <span className="w-1 h-4 bg-white rounded-full animate-wave4" />
                <Square className="w-2.5 h-2.5 fill-white ml-0.5 opacity-90" />
              </div>
            )}
            {micState === "processing" && <Loader2 className="w-7 h-7 animate-spin" />}
            {micState === "speaking" && <Volume2 className="w-7 h-7 animate-pulse" />}
          </button>
        </div>

        {/* Right Zone: Clean Localized Status Pill */}
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={onMicTap}
            className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold leading-snug text-right max-w-[126px] truncate transition-colors ${
              micState === "listening" || micState === "speaking"
                ? "bg-rose-100 text-rose-800"
                : micState === "processing"
                ? "bg-indigo-100 text-indigo-800"
                : "bg-orange-50 text-orange-800 border border-orange-200/70"
            }`}
          >
            {micState === "listening" || micState === "speaking" ? t.micStopHint : stateLabel}
          </button>
        </div>
      </div>

      {/* LAYER 4: Unobstructed 3-Tab Bottom Navigation */}
      <nav
        aria-label="Primary Tabs"
        className="bg-white border-t border-stone-200 h-16 px-2 grid grid-cols-3 items-center"
      >
        <button
          type="button"
          onClick={() => onSelectTab("log")}
          className="min-h-[52px] flex flex-col items-center justify-center rounded-xl transition-colors"
        >
          <div
            className={`px-3.5 py-1 rounded-full transition-colors ${
              activeTab === "log" ? "bg-orange-50 text-orange-600" : "text-slate-500"
            }`}
          >
            <BookOpen className="w-5 h-5" />
          </div>
          <span
            className={`text-[11px] mt-0.5 leading-snug ${
              activeTab === "log" ? "text-slate-900 font-bold" : "text-slate-500 font-medium"
            }`}
          >
            {t.tabLog}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("dues")}
          className="min-h-[52px] flex flex-col items-center justify-center rounded-xl transition-colors relative"
        >
          <div
            className={`relative px-3.5 py-1 rounded-full transition-colors ${
              activeTab === "dues" ? "bg-orange-50 text-orange-600" : "text-slate-500"
            }`}
          >
            <Wallet className="w-5 h-5" />
            {pendingDuesCount > 0 && (
              <span className="absolute -top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                {pendingDuesCount}
              </span>
            )}
          </div>
          <span
            className={`text-[11px] mt-0.5 leading-snug ${
              activeTab === "dues" ? "text-slate-900 font-bold" : "text-slate-500 font-medium"
            }`}
          >
            {t.tabDues}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("bank")}
          className="min-h-[52px] flex flex-col items-center justify-center rounded-xl transition-colors relative"
        >
          <div
            className={`relative px-3.5 py-1 rounded-full transition-colors ${
              activeTab === "bank" ? "bg-orange-50 text-orange-600" : "text-slate-500"
            }`}
          >
            <ShieldCheck className="w-5 h-5" />
            {hasScamAlert && (
              <span className="absolute top-0.5 right-2 w-2.5 h-2.5 rounded-full bg-red-600 ring-2 ring-white animate-pulse" />
            )}
          </div>
          <span
            className={`text-[11px] mt-0.5 leading-snug ${
              activeTab === "bank" ? "text-slate-900 font-bold" : "text-slate-500 font-medium"
            }`}
          >
            {t.tabBank}
          </span>
        </button>
      </nav>
    </div>
  );
};
