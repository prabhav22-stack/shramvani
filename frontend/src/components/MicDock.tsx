import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Keyboard,
  Loader2,
  Mic,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { LanguageCode, MicState, TabId } from "../types";

const QUICK_VOICE_DEMOS = [
  {
    id: "self_corr",
    label: "Self-Correction (₹500 → ₹600)",
    payload: "Sharma ji ke yahan dedh din ka kaam, 500... nahi 600 ka wire liya",
  },
  {
    id: "disambig",
    label: "Client Disambiguation",
    payload: "Sharma ji ne 1000 rupay kharchi diya",
  },
  {
    id: "query",
    label: "Balance Query (?)",
    payload: "Sharma ji ka kitna baaki hai?",
  },
  {
    id: "workday",
    label: "Multi-Entry Workday",
    payload: "Verma ji ke yahan aadha din kaam aur 350 ka pipe samaan",
  },
];

interface MicDockProps {
  language: LanguageCode;
  activeTab: TabId;
  micState: MicState;
  interimText: string;
  silenceRemainingMs: number;
  silenceTotalMs?: number;
  lastSpokenText: string;
  audioMuted: boolean;
  pendingDuesCount: number;
  hasScamAlert: boolean;
  openTypeBarSignal?: number;
  onSelectTab: (tab: TabId) => void;
  onMicTap: () => void;
  onMicStartHold: () => void;
  onMicReleaseHold: () => void;
  onReplayLast: () => void;
  onToggleMute: () => void;
  onSubmitTypedTranscript: (text: string) => void;
  onSimulateDemoScenario?: (payload: string) => void;
}

export const MicDock: React.FC<MicDockProps> = ({
  language,
  activeTab,
  micState,
  interimText,
  silenceRemainingMs,
  silenceTotalMs = 3000,
  lastSpokenText,
  audioMuted,
  pendingDuesCount,
  hasScamAlert,
  openTypeBarSignal = 0,
  onSelectTab,
  onMicTap,
  onMicStartHold,
  onMicReleaseHold,
  onReplayLast,
  onToggleMute,
  onSubmitTypedTranscript,
  onSimulateDemoScenario,
}) => {
  const t = TRANSLATIONS[language];
  const [showTypeBar, setShowTypeBar] = useState(false);
  const [showDemoDrawer, setShowDemoDrawer] = useState(false);
  const [typedText, setTypedText] = useState("");

  // Track Hold-to-Talk vs Tap-to-Talk (~250ms threshold)
  const holdTimerRef = useRef<number | null>(null);
  const isHoldingRef = useRef<boolean>(false);
  const justReleasedHoldRef = useRef<boolean>(false);

  useEffect(() => {
    if (openTypeBarSignal > 0) {
      setShowDemoDrawer(false);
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
    // If just released from a hold-to-talk gesture, onPointerUp already stopped & parsed it
    if (isHoldingRef.current || justReleasedHoldRef.current) return;
    onMicTap();
  };

  const stateLabel =
    micState === "listening"
      ? t.micListening
      : micState === "processing"
      ? t.micProcessing
      : micState === "speaking"
      ? t.micSpeaking
      : t.micIdle;

  const silencePct = Math.max(
    0,
    Math.min(100, (silenceRemainingMs / Math.max(1000, silenceTotalMs)) * 100)
  );
  const ringCircumference = 2 * Math.PI * 39;
  const ringDashOffset = ringCircumference * (1 - silencePct / 100);

  return (
    <div className="shrink-0 z-30 bg-[#F8FAFC] no-print">
      {/* Phase 5: Collapsible Interactive Voice Demo Scenarios Drawer above MicDock */}
      {onSimulateDemoScenario && (
        <div className="px-4 pt-1 flex flex-col items-center">
          {showDemoDrawer && (
            <div className="w-full mb-1.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_-6px_20px_rgba(15,23,42,0.08)] p-2.5 space-y-1.5 animate-slideUp">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-bold text-[#1D4ED8] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t.demoScenariosToggle}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowDemoDrawer(false)}
                  className="p-0.5 text-[#64748B] hover:text-[#0F172A]"
                  aria-label={t.cancel}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {QUICK_VOICE_DEMOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setShowDemoDrawer(false);
                      onSimulateDemoScenario(sc.payload);
                    }}
                    className="text-left rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#1D4ED8]/50 px-2.5 py-2 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold text-[#0F172A]">
                      <span className="truncate">{sc.label}</span>
                      <Play className="w-2.5 h-2.5 text-[#1D4ED8] fill-[#1D4ED8] shrink-0" />
                    </div>
                    <div className="text-[9.5px] text-[#64748B] truncate mt-0.5">
                      “{sc.payload}”
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {micState === "idle" && (
            <button
              type="button"
              onClick={() => {
                setShowTypeBar(false);
                setShowDemoDrawer((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[10.5px] font-bold text-[#475569] hover:text-[#1D4ED8] shadow-[0_1px_4px_rgba(15,23,42,0.04)] transition-colors"
            >
              <Sparkles className="w-3 h-3 text-[#1D4ED8]" />
              <span>{t.demoScenariosToggle}</span>
              {showDemoDrawer ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronUp className="w-3 h-3" />
              )}
            </button>
          )}
        </div>
      )}

      {/* Collapsible Keyboard Input Drawer */}
      {showTypeBar && (
        <form
          onSubmit={handleSendTyped}
          className="bg-white border-t border-[#EAE3D7] px-3 py-2.5 shadow-[0_-8px_24px_rgba(28,25,23,0.08)] flex items-center gap-2 animate-slideUp"
        >
          <input
            type="text"
            autoFocus
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder={t.typeFallbackPlaceholder}
            className="flex-1 text-sm px-3 py-2 rounded-xl bg-[#F7F4EE] border border-[#DFD5C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D94E28] text-[#1C1917]"
          />
          {typedText && (
            <button
              type="button"
              aria-label="Clear text"
              onClick={() => setTypedText("")}
              className="p-2 rounded-xl text-[#78716C] hover:text-[#1C1917] hover:bg-[#F5EFE4]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            disabled={!typedText.trim()}
            aria-label="Send voice command"
            className="px-3.5 py-2 rounded-xl bg-[#0E3A35] hover:bg-[#134741] disabled:bg-stone-300 text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* Floating Dynamic Voice Status Pill (on non-Log tabs or processing/speaking) */}
      {(micState === "processing" ||
        micState === "speaking" ||
        (micState === "listening" && activeTab !== "log")) && (
        <div className="px-3 pt-2 pb-1 bg-[#F7F4EE]/95 border-t border-[#EAE3D7] animate-slideUp">
          {micState === "listening" && (
            <div className="rounded-2xl bg-[#F0FDFA] border border-[#99F6E4] px-3.5 py-2 space-y-1.5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex items-center gap-0.5 h-4 shrink-0">
                    <span className="w-1 h-2 bg-[#0D9488] rounded-full animate-wave1" />
                    <span className="w-1 h-3.5 bg-[#0D9488] rounded-full animate-wave2" />
                    <span className="w-1 h-4 bg-[#0D9488] rounded-full animate-wave3" />
                    <span className="w-1 h-3 bg-[#0D9488] rounded-full animate-wave4" />
                    <span className="w-1 h-3.5 bg-[#0D9488] rounded-full animate-wave5" />
                  </div>
                  <span className="text-xs font-bold text-[#0F766E] truncate leading-relaxed">
                    {interimText ? `"${interimText}"` : t.micListening}
                  </span>
                </div>
                <span className="text-[10px] font-extrabold text-[#0D9488] tabular-nums shrink-0">
                  {(silenceRemainingMs / 1000).toFixed(1)}s
                </span>
              </div>
              <div className="h-1 w-full rounded-full bg-[#CCFBF1] overflow-hidden">
                <div
                  className="h-full bg-[#0D9488] transition-all duration-100"
                  style={{ width: `${silencePct}%` }}
                />
              </div>
            </div>
          )}

          {micState === "processing" && (
            <div className="rounded-2xl bg-[#EEF2FC] border border-[#C7D5F7] px-3.5 py-2 flex items-center justify-center gap-2 shadow-sm">
              <Loader2 className="w-4 h-4 text-[#2447A8] animate-spin" />
              <span className="text-xs font-bold text-[#1E3A8A] leading-relaxed">
                {t.micProcessing}
              </span>
            </div>
          )}

          {micState === "speaking" && (
            <button
              type="button"
              onClick={onMicTap}
              className="w-full rounded-2xl bg-[#E9F7F1] border border-[#B7E4D1] px-3.5 py-2 flex items-center justify-between gap-2 shadow-sm"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Volume2 className="w-4 h-4 text-[#0D7A52] animate-pulse shrink-0" />
                <span className="text-xs font-bold text-[#064E3B] truncate leading-relaxed">
                  {lastSpokenText || t.micSpeaking}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#B7E4D1] text-[#064E3B] text-[10px] font-extrabold shrink-0">
                {t.micStopHint}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Minimalist VyaparVoice Voice Dock */}
      <div className="bg-gradient-to-t from-[#F8FAFC] via-[#F8FAFC] to-[#F8FAFC]/85 px-5 pt-2 pb-2.5 grid grid-cols-[1fr_auto_1fr] items-center">
        {/* Left: Minimal Keyboard Type Toggle */}
        <div className="flex flex-col items-start">
          <button
            type="button"
            onClick={() => {
              setShowDemoDrawer(false);
              setShowTypeBar((v) => !v);
            }}
            aria-label={t.typeFallbackToggle}
            title={t.typeFallbackToggle}
            className={`w-10 h-10 rounded-full flex items-center justify-center border transition-all active:scale-95 shadow-[0_2px_6px_rgba(15,23,42,0.04)] ${
              showTypeBar
                ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                : "bg-white hover:bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]"
            }`}
          >
            <Keyboard className="w-4 h-4" />
          </button>
          <span className="text-[10px] font-medium text-[#64748B] mt-1 pl-2">
            {t.micTypeShort}
          </span>
        </div>

        {/* Center: VyaparVoice Dual-Ring 72px Royal Blue / Voice Teal Mic Orb */}
        <div className="flex flex-col items-center">
          <div className="relative w-[84px] h-[84px] flex items-center justify-center">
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
                {/* Circular SVG Silence Countdown Progress Ring around the 72px Mic Orb */}
                <svg
                  viewBox="0 0 84 84"
                  className="absolute inset-0 w-[84px] h-[84px] -rotate-90 pointer-events-none z-20"
                  aria-hidden="true"
                >
                  <circle
                    cx="42"
                    cy="42"
                    r="39"
                    fill="none"
                    stroke="#CCFBF1"
                    strokeWidth="3.5"
                  />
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
              aria-label={stateLabel}
              className={`relative z-10 w-[72px] h-[72px] rounded-full flex items-center justify-center border-2 border-white transition-all duration-200 active:scale-95 select-none ${
                micState === "listening"
                  ? "bg-gradient-to-b from-[#0D9488] to-[#0F766E] text-white shadow-[0_10px_28px_rgba(13,148,136,0.38)] scale-105"
                  : micState === "processing"
                  ? "bg-gradient-to-b from-[#1E40AF] to-[#1E3A8A] text-white shadow-[0_10px_24px_rgba(29,78,216,0.34)]"
                  : micState === "speaking"
                  ? "bg-gradient-to-b from-[#16A34A] to-[#15803D] text-white shadow-[0_10px_24px_rgba(22,163,74,0.32)]"
                  : "bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_10px_24px_rgba(29,78,216,0.30)] hover:from-[#1D4ED8] hover:to-[#1E40AF] hover:scale-[1.03]"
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
          {/* Clean spacious caption */}
          <span
            className={`text-[12px] font-medium mt-0.5 whitespace-nowrap ${
              micState === "listening" ? "text-[#0D9488] font-semibold" : "text-[#64748B]"
            }`}
          >
            {micState === "idle"
              ? t.micIdle
              : micState === "listening"
              ? t.tapMicToFinish
              : micState === "speaking"
              ? t.micStopHint
              : isHoldingRef.current
              ? t.micHoldHint
              : stateLabel}
          </span>
        </div>

        {/* Right: Audio Replay / Mute Toggle */}
        <div className="flex flex-col items-end">
          <button
            type="button"
            onClick={lastSpokenText || micState === "speaking" ? onReplayLast : onToggleMute}
            aria-label={audioMuted ? t.mutedAudioShort : t.replayAudioShort}
            title={audioMuted ? t.mutedAudioShort : t.replayAudioShort}
            className={`w-10 h-10 rounded-full flex items-center justify-center border transition-all active:scale-95 shadow-[0_2px_6px_rgba(15,23,42,0.04)] ${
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

      {/* Ultra-Clean 3-Tab Bottom Navigation */}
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
            <span className="absolute top-0 left-6 right-6 h-[2.5px] rounded-b-full bg-[#1D4ED8]" />
          )}
          <BookOpen
            className={`w-5 h-5 ${
              activeTab === "log" ? "text-[#1D4ED8]" : "text-[#64748B]"
            }`}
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
          className="relative flex flex-col items-center justify-center transition-colors"
        >
          {activeTab === "dues" && (
            <span className="absolute top-0 left-6 right-6 h-[2.5px] rounded-b-full bg-[#1D4ED8]" />
          )}
          <div className="relative">
            <Wallet
              className={`w-5 h-5 ${
                activeTab === "dues" ? "text-[#1D4ED8]" : "text-[#64748B]"
              }`}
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
            <span className="absolute top-0 left-6 right-6 h-[2.5px] rounded-b-full bg-[#1D4ED8]" />
          )}
          <div className="relative">
            <ShieldCheck
              className={`w-5 h-5 ${
                activeTab === "bank" ? "text-[#1D4ED8]" : "text-[#64748B]"
              }`}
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
