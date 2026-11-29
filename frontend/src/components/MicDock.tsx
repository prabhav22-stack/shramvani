import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Keyboard,
  Loader2,
  Mic,
  Send,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { DemoRole } from "../hooks/useVoice";
import { LanguageCode, MicState, TabId } from "../types";

interface MicDockProps {
  language: LanguageCode;
  activeTab: TabId;
  micState: MicState;
  demoRole?: DemoRole;
  interimText: string;
  silenceRemainingMs: number;
  silenceTotalMs?: number;
  lastSpokenText: string;
  audioMuted: boolean;
  pendingDuesCount: number;
  hasScamAlert: boolean;
  openTypeBarSignal?: number;
  tutorialMicIcon?: boolean;
  onSelectTab: (tab: TabId) => void;
  onMicTap: () => void;
  onMicStartHold: () => void;
  onMicReleaseHold: () => void;
  onReplayLast: () => void;
  onToggleMute: () => void;
  onSkipDemo?: () => void;
  onSubmitTypedTranscript: (text: string) => void;
}

export const MicDock: React.FC<MicDockProps> = ({
  language,
  activeTab,
  micState,
  demoRole = null,
  interimText,
  silenceRemainingMs,
  silenceTotalMs = 3000,
  lastSpokenText,
  audioMuted,
  pendingDuesCount,
  hasScamAlert,
  openTypeBarSignal = 0,
  tutorialMicIcon = false,
  onSelectTab,
  onMicTap,
  onMicStartHold,
  onMicReleaseHold,
  onReplayLast,
  onToggleMute,
  onSkipDemo,
  onSubmitTypedTranscript,
}) => {
  const t = TRANSLATIONS[language];
  const [showTypeBar, setShowTypeBar] = useState(false);
  const [typedText, setTypedText] = useState("");

  // Track Hold-to-Talk vs Tap-to-Talk (~250ms threshold)
  const holdTimerRef = useRef<number | null>(null);
  const isHoldingRef = useRef<boolean>(false);
  const justReleasedHoldRef = useRef<boolean>(false);

  useEffect(() => {
    if (openTypeBarSignal > 0) {
      setShowTypeBar(true);
    }
  }, [openTypeBarSignal]);

  const handleSendTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedText.trim()) return;
    onSubmitTypedTranscript(typedText.trim());
    setTypedText("");
    setShowTypeBar(false);
  };

  const handlePointerDown = () => {
    if (micState !== "idle") return;
    isHoldingRef.current = false;
    justReleasedHoldRef.current = false;
    holdTimerRef.current = window.setTimeout(() => {
      isHoldingRef.current = true;
      onMicStartHold();
    }, 250);
  };

  const handlePointerUpOrCancel = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (isHoldingRef.current) {
      isHoldingRef.current = false;
      justReleasedHoldRef.current = true;
      window.setTimeout(() => {
        justReleasedHoldRef.current = false;
      }, 90);
      onMicReleaseHold();
    }
  };

  const handleClickMic = () => {
    if (isHoldingRef.current || justReleasedHoldRef.current) return;
    onMicTap();
  };

  const listeningLabel = t.micListening;
  const processingLabel = t.micProcessing;
  const speakingLabel = t.micSpeaking;

  const stateLabel =
    micState === "listening"
      ? listeningLabel
      : micState === "processing"
      ? processingLabel
      : micState === "speaking"
      ? speakingLabel
      : t.micIdle;

  const silencePct = Math.max(
    0,
    Math.min(100, (silenceRemainingMs / Math.max(1000, silenceTotalMs)) * 100)
  );
  const ringCircumference = 2 * Math.PI * 39;
  const ringDashOffset = ringCircumference * (1 - silencePct / 100);

  return (
    <div className="shrink-0 z-30 bg-[#F8FAFC] border-t border-[#E2E8F0] no-print">
      {/* Collapsible Keyboard Input Drawer (only when toggled or browser unsupported) */}
      {showTypeBar && (
        <form
          onSubmit={handleSendTyped}
          className="bg-white border-b border-[#E2E8F0] px-3.5 py-2.5 flex items-center gap-2 animate-slideUp"
        >
          <input
            type="text"
            autoFocus
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder={t.typeFallbackPlaceholder}
            className="flex-1 text-sm px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] text-[#0F172A]"
          />
          {typedText && (
            <button
              type="button"
              aria-label="Clear text"
              onClick={() => setTypedText("")}
              className="p-2 rounded-xl text-[#64748B] hover:text-[#0F172A]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            disabled={!typedText.trim()}
            aria-label="Send voice command"
            className="px-3.5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-300 text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* Floating Dynamic Voice Status Pill (non-Log tabs or speaking) */}
      {(micState === "processing" ||
        micState === "speaking" ||
        (micState === "listening" && activeTab !== "log")) && (
        <div className="px-4 pt-2 pb-1 bg-[#F8FAFC] animate-slideUp">
          {micState === "listening" && (
            <div
              className={`rounded-xl border px-3 py-2 space-y-1.5 ${
                demoRole === "worker"
                  ? "bg-[#F0FDFA] border-[#99F6E4]"
                  : "bg-[#F0FDFA] border-[#99F6E4]"
              }`}
            >
              {demoRole === "worker" && (
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F0FDFA] border border-[#99F6E4] text-[#0D9488] text-[10.5px] font-extrabold">
                    <span>{language === "en" ? "🎙️ Worker speaking" : "🎙️ कारीगर बोल रहा है"}</span>
                  </span>
                  {onSkipDemo && (
                    <button
                      type="button"
                      onClick={onSkipDemo}
                      className="px-2 py-0.5 rounded-full bg-white border border-[#99F6E4] text-[#0D9488] text-[10px] font-bold hover:bg-[#CCFBF1]"
                    >
                      Skip / Mute Demo Audio
                    </button>
                  )}
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[12.5px] font-bold truncate ${
                    demoRole === "worker" ? "text-[#0D9488]" : "text-[#0D9488]"
                  }`}
                >
                  {interimText ? `“${interimText}”` : demoRole === "worker" ? (language === "en" ? "Worker speaking..." : "कारीगर बोल रहा है...") : listeningLabel}
                </span>
                <span className="text-[10.5px] font-extrabold text-[#0D9488] tabular-nums shrink-0">
                  {(silenceRemainingMs / 1000).toFixed(1)}s
                </span>
              </div>
            </div>
          )}

          {micState === "processing" && (
            <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-2 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 text-[#1D4ED8] animate-spin shrink-0" />
              <span className="text-[12.5px] font-bold text-[#1E40AF] truncate">
                {processingLabel}
              </span>
            </div>
          )}

          {micState === "speaking" && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10.5px] font-extrabold">
                  <Volume2 className="w-3.5 h-3.5 text-emerald-700 animate-pulse shrink-0" />
                  <span>🔊 ShramVani Reply</span>
                </span>
                {demoRole === "assistant" && onSkipDemo ? (
                  <button
                    type="button"
                    onClick={onSkipDemo}
                    className="px-2 py-0.5 rounded-full bg-white border border-emerald-300 text-emerald-800 text-[10px] font-bold hover:bg-emerald-100"
                  >
                    Skip / Mute Demo Audio
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onMicTap}
                    className="px-2 py-0.5 rounded-full bg-white border border-emerald-300 text-emerald-800 text-[10px] font-bold shrink-0"
                  >
                    {t.micStopHint}
                  </button>
                )}
              </div>
              <div className="rounded-lg bg-emerald-100/70 px-2.5 py-1.5 text-[12.5px] font-semibold text-emerald-950 leading-snug line-clamp-3">
                {lastSpokenText || speakingLabel}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tier 1: Mic Dock (72px Orb + Left Keyboard + Right Replay/Mute + Quiet Plain-Text Caption) */}
      <div className="px-5 pt-2 pb-2 grid grid-cols-[1fr_auto_1fr] items-center">
        <div className="flex flex-col items-start">
          <button
            type="button"
            onClick={() => setShowTypeBar((v) => !v)}
            aria-label={t.typeFallbackToggle}
            title={t.typeFallbackToggle}
            className={`w-10 h-10 rounded-full flex items-center justify-center border transition-colors active:scale-95 ${
              showTypeBar
                ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                : "bg-white hover:bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]"
            }`}
          >
            <Keyboard className="w-4 h-4" />
          </button>
          <span className="text-[10px] font-medium text-[#64748B] mt-1 pl-2">{t.micTypeShort}</span>
        </div>

        <div className="flex flex-col items-center">
          <div
          data-tour="mic"
          className="relative w-[84px] h-[84px] flex items-center justify-center"
        >
            {micState === "idle" && (
              <>
                <span className="absolute inset-0 rounded-full bg-[#1D4ED8]/14 animate-idleBreath pointer-events-none" />
                <span
                  className="absolute inset-1.5 rounded-full bg-[#1D4ED8]/10 animate-idleBreath pointer-events-none"
                  style={{ animationDelay: "0.45s" }}
                />
              </>
            )}
            {micState === "listening" && (
              <>
                <span className="absolute inset-0 rounded-full bg-[#0D9488]/20 animate-activePulse pointer-events-none" />
                <svg
                  viewBox="0 0 84 84"
                  className="absolute inset-0 w-[84px] h-[84px] -rotate-90 pointer-events-none z-20"
                  aria-hidden="true"
                >
                  <circle cx="42" cy="42" r="39" fill="none" stroke="#CCFBF1" strokeWidth="3.5" />
                  <circle
                    cx="42"
                    cy="42"
                    r="39"
                    fill="none"
                    stroke="#0D9488"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                    className="transition-[stroke-dashoffset] duration-100 ease-linear"
                  />
                </svg>
              </>
            )}
            <button
              type="button"
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              onClick={handleClickMic}
              data-demo-mic="true"
              data-demo-state={micState}
              aria-label={stateLabel}
              className={`relative z-10 w-[72px] h-[72px] rounded-full flex items-center justify-center border-2 border-white transition-all duration-150 active:scale-95 select-none ${
                tutorialMicIcon
                  ? "bg-[#1D4ED8] text-white"
                  : micState === "listening"
                  ? "bg-[#0D9488] text-white scale-105"
                  : micState === "processing"
                  ? "bg-[#1E40AF] text-white"
                  : micState === "speaking"
                  ? "bg-[#16A34A] text-white"
                  : "bg-[#1D4ED8] hover:bg-[#1E40AF] text-white"
              }`}
            >
              {(micState === "idle" || tutorialMicIcon) && <Mic className="w-7 h-7" />}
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
              {micState === "speaking" && !tutorialMicIcon && <Volume2 className="w-7 h-7 animate-pulse" />}
            </button>
          </div>
          {/* Quiet Plain-Text Caption (NEVER a fake pill button) */}
          <span
            className={`text-[11.5px] font-medium mt-0.5 whitespace-nowrap ${
              micState === "listening" ? "text-[#0D9488] font-semibold" : "text-[#64748B]"
            }`}
          >
            {micState === "idle"
              ? t.micIdle
              : micState === "listening"
              ? demoRole === "worker"
                ? (language === "en" ? "Worker speaking..." : "कारीगर बोल रहा है...")
                : t.tapMicToFinish
              : micState === "speaking"
              ? demoRole === "assistant"
                ? "ShramVani Replying..."
                : t.micStopHint
              : stateLabel}
          </span>
        </div>

        <div className="flex flex-col items-end">
          <button
            type="button"
            onClick={lastSpokenText || micState === "speaking" ? onReplayLast : onToggleMute}
            data-demo-replay="true"
            data-demo-text={lastSpokenText}
            aria-label={audioMuted ? t.mutedAudioShort : t.replayAudioShort}
            title={audioMuted ? t.mutedAudioShort : t.replayAudioShort}
            className={`w-10 h-10 rounded-full flex items-center justify-center border transition-colors active:scale-95 ${
              micState === "speaking"
                ? "bg-[#16A34A] text-white border-[#16A34A]"
                : audioMuted
                ? "bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]"
                : "bg-white hover:bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]"
            }`}
          >
            {audioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <span className="text-[10px] font-medium text-[#64748B] mt-1 pr-1">
            {audioMuted ? t.mutedAudioShort : t.replayAudioShort}
          </span>
        </div>
      </div>

      {/* Tier 2: Slim Unobstructed 54px 3-Tab Bar */}
      <nav
        aria-label="Primary Tabs"
        className="bg-white border-t border-[#E2E8F0] h-[54px] px-2 grid grid-cols-3 items-stretch"
      >
        <button
          type="button"
          onClick={() => onSelectTab("log")}
          className="relative flex flex-col items-center justify-center transition-colors"
        >
          {activeTab === "log" && (
            <span className="absolute top-0 left-7 right-7 h-[2.5px] rounded-b-full bg-[#1D4ED8]" />
          )}
          <BookOpen
            className={`w-5 h-5 ${activeTab === "log" ? "text-[#1D4ED8]" : "text-[#64748B]"}`}
          />
          <span
            className={`text-[11px] mt-0.5 leading-tight ${
              activeTab === "log" ? "text-[#0F172A] font-bold" : "text-[#64748B] font-medium"
            }`}
          >
            {t.tabLog}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("dues")}
          data-tour="dues-tab"
          className="relative flex flex-col items-center justify-center transition-colors"
        >
          {activeTab === "dues" && (
            <span className="absolute top-0 left-7 right-7 h-[2.5px] rounded-b-full bg-[#1D4ED8]" />
          )}
          <div className="relative">
            <Wallet
              className={`w-5 h-5 ${activeTab === "dues" ? "text-[#1D4ED8]" : "text-[#64748B]"}`}
            />
            {pendingDuesCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#1D4ED8] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {pendingDuesCount}
              </span>
            )}
          </div>
          <span
            className={`text-[11px] mt-0.5 leading-tight ${
              activeTab === "dues" ? "text-[#0F172A] font-bold" : "text-[#64748B] font-medium"
            }`}
          >
            {t.tabDues}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("bank")}
          className="relative flex flex-col items-center justify-center transition-colors"
        >
          {activeTab === "bank" && (
            <span className="absolute top-0 left-7 right-7 h-[2.5px] rounded-b-full bg-[#1D4ED8]" />
          )}
          <div className="relative">
            <ShieldCheck
              className={`w-5 h-5 ${activeTab === "bank" ? "text-[#1D4ED8]" : "text-[#64748B]"}`}
            />
            {hasScamAlert && (
              <span className="absolute -top-0.5 -right-1.5 w-2.5 h-2.5 rounded-full bg-[#DC2626] ring-2 ring-white animate-pulse" />
            )}
          </div>
          <span
            className={`text-[11px] mt-0.5 leading-tight ${
              activeTab === "bank" ? "text-[#0F172A] font-bold" : "text-[#64748B] font-medium"
            }`}
          >
            {t.tabBank}
          </span>
        </button>
      </nav>
    </div>
  );
};
