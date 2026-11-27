import React, { useRef, useState } from "react";
import {
  BookOpen,
  HelpCircle,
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
import { LanguageCode, MicState, TabId } from "../types";

interface MicDockProps {
  language: LanguageCode;
  activeTab: TabId;
  micState: MicState;
  interimText: string;
  silenceRemainingMs: number;
  lastSpokenText: string;
  audioMuted: boolean;
  pendingDuesCount: number;
  hasScamAlert: boolean;
  onSelectTab: (tab: TabId) => void;
  onMicTap: () => void;
  onMicStartHold: () => void;
  onMicReleaseHold: () => void;
  onReplayLast: () => void;
  onToggleMute: () => void;
  onSubmitTypedTranscript: (text: string) => void;
}

export const MicDock: React.FC<MicDockProps> = ({
  language,
  activeTab,
  micState,
  interimText,
  silenceRemainingMs,
  lastSpokenText,
  audioMuted,
  pendingDuesCount,
  hasScamAlert,
  onSelectTab,
  onMicTap,
  onMicStartHold,
  onMicReleaseHold,
  onReplayLast,
  onToggleMute,
  onSubmitTypedTranscript,
}) => {
  const t = TRANSLATIONS[language];
  const [showTypeBar, setShowTypeBar] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [typedText, setTypedText] = useState("");

  // Track Hold-to-Talk vs Tap-to-Talk (>350ms = hold)
  const holdTimerRef = useRef<number | null>(null);
  const isHoldingRef = useRef<boolean>(false);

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
    holdTimerRef.current = window.setTimeout(() => {
      isHoldingRef.current = true;
      onMicStartHold();
    }, 350);
  };

  const handlePointerUpOrCancel = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (isHoldingRef.current) {
      isHoldingRef.current = false;
      onMicReleaseHold();
    }
  };

  const handleClickMic = () => {
    // If released from a hold-to-talk gesture, onPointerUp already stopped it
    if (isHoldingRef.current) return;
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

  const silencePct = Math.max(0, Math.min(100, (silenceRemainingMs / 3000) * 100));

  const activeHints =
    activeTab === "dues"
      ? t.voiceHintsDues
      : activeTab === "bank"
      ? t.voiceHintsBank
      : t.voiceHintsLog;

  return (
    <div className="shrink-0 z-30 bg-[#F7F4EE] no-print">
      {/* Contextual "What Can I Say?" Voice Hint Chips */}
      {showHints && (
        <div className="bg-white border-t border-[#EAE3D7] px-3 py-2.5 shadow-[0_-6px_20px_rgba(28,25,23,0.06)] space-y-1.5 animate-slideUp">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-[#0E3A35]">{t.voiceHintsLabel}</span>
            <button
              type="button"
              onClick={() => setShowHints(false)}
              className="p-0.5 text-[#78716C] hover:text-[#1C1917]"
              aria-label={t.cancel}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeHints.map((hint, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setShowHints(false);
                  if (activeTab === "bank" && idx === 0) return;
                  onSubmitTypedTranscript(hint);
                }}
                className="px-2.5 py-1 rounded-full bg-[#F7F4EE] hover:bg-[#FCECE6] border border-[#EAE3D7] text-[11px] font-semibold text-[#1C1917] text-left transition-colors"
              >
                “{hint}”
              </button>
            ))}
          </div>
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

      {/* Floating Dynamic Voice Status Pill (listening / processing / speaking) */}
      {micState !== "idle" && (
        <div className="px-3 pt-2 pb-1 bg-[#F7F4EE]/95 border-t border-[#EAE3D7] animate-slideUp">
          {micState === "listening" && (
            <div className="rounded-2xl bg-[#FFF1EE] border border-[#F5C2B4] px-3.5 py-2 space-y-1.5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex items-center gap-0.5 h-4 shrink-0">
                    <span className="w-1 h-2 bg-[#D94E28] rounded-full animate-wave1" />
                    <span className="w-1 h-3.5 bg-[#D94E28] rounded-full animate-wave2" />
                    <span className="w-1 h-4 bg-[#D94E28] rounded-full animate-wave3" />
                    <span className="w-1 h-3 bg-[#D94E28] rounded-full animate-wave4" />
                    <span className="w-1 h-3.5 bg-[#D94E28] rounded-full animate-wave5" />
                  </div>
                  <span className="text-xs font-bold text-[#7C2D12] truncate leading-relaxed">
                    {interimText ? `"${interimText}"` : t.micListening}
                  </span>
                </div>
                <span className="text-[10px] font-extrabold text-[#B83312] tabular-nums shrink-0">
                  {(silenceRemainingMs / 1000).toFixed(1)}s
                </span>
              </div>
              <div className="h-1 w-full rounded-full bg-[#F5C2B4]/50 overflow-hidden">
                <div
                  className="h-full bg-[#D94E28] transition-all duration-100"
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

      {/* Sculpted 3-Zone Voice Console */}
      <div className="bg-[#F7F4EE]/95 backdrop-blur-md border-t border-[#EAE3D7] px-4 pt-2 pb-1.5 grid grid-cols-[1fr_auto_1fr] items-center">
        {/* Left: Keyboard Toggle + Voice Hint Trigger */}
        <div className="flex flex-col items-start">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setShowHints(false);
                setShowTypeBar((v) => !v);
              }}
              aria-label={t.typeFallbackToggle}
              className={`w-11 h-11 rounded-full flex items-center justify-center border transition-all active:scale-95 shadow-sm ${
                showTypeBar
                  ? "bg-[#0E3A35] text-[#FFFDF8] border-[#0E3A35]"
                  : "bg-white hover:bg-[#F5EFE4] text-[#44403C] border-[#DFD5C5]"
              }`}
            >
              <Keyboard className="w-4.5 h-4.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowTypeBar(false);
                setShowHints((v) => !v);
              }}
              aria-label={t.voiceHintsLabel}
              title={t.voiceHintsLabel}
              className={`w-7 h-7 rounded-full flex items-center justify-center border transition-colors ${
                showHints
                  ? "bg-[#0E3A35] text-[#FCD34D] border-[#0E3A35]"
                  : "bg-white hover:bg-[#F5EFE4] text-[#57534E] border-[#DFD5C5]"
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          </div>
          <span className="text-[10px] font-semibold text-[#78716C] mt-0.5 pl-2.5">
            {t.micTypeShort}
          </span>
        </div>

        {/* Center: Raised Terracotta-Vermilion Tactile Mic Orb (Tap OR Hold-to-Talk) */}
        <div className="flex flex-col items-center">
          <div className="relative flex items-center justify-center">
            {micState === "idle" && (
              <span className="absolute inset-0 rounded-full bg-[#D94E28]/30 animate-micBreathe pointer-events-none" />
            )}
            {micState === "listening" && (
              <span className="absolute inset-0 rounded-full bg-[#B91C3C]/35 animate-pulseRing pointer-events-none" />
            )}
            <button
              type="button"
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              onClick={handleClickMic}
              aria-label={stateLabel}
              className={`relative w-[64px] h-[64px] rounded-full flex items-center justify-center border-2 border-[#FFFDF8] transition-all active:scale-95 select-none ${
                micState === "listening"
                  ? "bg-gradient-to-b from-[#DC2626] to-[#991B1B] text-white shadow-[0_6px_20px_rgba(185,28,60,0.42)]"
                  : micState === "processing"
                  ? "bg-gradient-to-b from-[#2447A8] to-[#1E3A8A] text-white shadow-[0_6px_20px_rgba(36,71,168,0.35)]"
                  : micState === "speaking"
                  ? "bg-gradient-to-b from-[#0D7A52] to-[#065F46] text-white shadow-[0_6px_20px_rgba(13,122,82,0.35)]"
                  : "bg-gradient-to-b from-[#EC5B31] via-[#D94E28] to-[#B83312] text-white shadow-[0_6px_20px_rgba(217,78,40,0.38),inset_0_1px_1px_rgba(255,255,255,0.35)]"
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
          {/* Quiet passive helper text — never styled like a clickable pill */}
          <span className="text-[10px] font-medium text-[#78716C] mt-0.5 whitespace-nowrap">
            {micState === "idle"
              ? t.micIdle
              : micState === "speaking"
              ? t.micStopHint
              : isHoldingRef.current
              ? t.micHoldHint
              : stateLabel}
          </span>
        </div>

        {/* Right: Replay Last Voice + Mute Toggle */}
        <div className="flex flex-col items-end">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={audioMuted ? "Unmute audio" : "Mute audio"}
              title={audioMuted ? "Unmute audio" : "Mute audio"}
              className={`w-7 h-7 rounded-full flex items-center justify-center border transition-colors ${
                audioMuted
                  ? "bg-[#FDF0F2] border-[#F6C3CE] text-[#B91C3C]"
                  : "bg-white hover:bg-[#F5EFE4] border-[#DFD5C5] text-[#57534E]"
              }`}
            >
              {audioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onReplayLast}
              disabled={!lastSpokenText && micState !== "speaking"}
              aria-label={t.replayAudioShort}
              className={`w-11 h-11 rounded-full flex items-center justify-center border transition-all active:scale-95 shadow-sm ${
                micState === "speaking"
                  ? "bg-[#0D7A52] text-white border-[#0D7A52]"
                  : lastSpokenText
                  ? "bg-white hover:bg-[#F5EFE4] text-[#0E3A35] border-[#DFD5C5]"
                  : "bg-white/60 text-stone-300 border-[#EAE3D7]"
              }`}
            >
              <Volume2 className="w-4.5 h-4.5" />
            </button>
          </div>
          <span className="text-[10px] font-semibold text-[#78716C] mt-0.5 pr-1.5">
            {audioMuted ? t.mutedAudioShort : t.replayAudioShort}
          </span>
        </div>
      </div>

      {/* Bottom 3-Tab Navigation */}
      <nav
        aria-label="Primary Tabs"
        className="bg-white border-t border-[#EAE3D7] h-[56px] px-2 grid grid-cols-3 items-stretch"
      >
        <button
          type="button"
          onClick={() => onSelectTab("log")}
          className="relative flex flex-col items-center justify-center transition-colors"
        >
          {activeTab === "log" && (
            <span className="absolute top-0 left-5 right-5 h-[2.5px] rounded-b-full bg-[#D94E28]" />
          )}
          <BookOpen
            className={`w-5 h-5 ${
              activeTab === "log" ? "text-[#D94E28]" : "text-[#78716C]"
            }`}
          />
          <span
            className={`text-[11px] mt-0.5 leading-tight ${
              activeTab === "log" ? "text-[#1C1917] font-extrabold" : "text-[#78716C] font-medium"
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
            <span className="absolute top-0 left-5 right-5 h-[2.5px] rounded-b-full bg-[#D94E28]" />
          )}
          <div className="relative">
            <Wallet
              className={`w-5 h-5 ${
                activeTab === "dues" ? "text-[#D94E28]" : "text-[#78716C]"
              }`}
            />
            {pendingDuesCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#D94E28] text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                {pendingDuesCount}
              </span>
            )}
          </div>
          <span
            className={`text-[11px] mt-0.5 leading-tight ${
              activeTab === "dues" ? "text-[#1C1917] font-extrabold" : "text-[#78716C] font-medium"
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
            <span className="absolute top-0 left-5 right-5 h-[2.5px] rounded-b-full bg-[#D94E28]" />
          )}
          <div className="relative">
            <ShieldCheck
              className={`w-5 h-5 ${
                activeTab === "bank" ? "text-[#D94E28]" : "text-[#78716C]"
              }`}
            />
            {hasScamAlert && (
              <span className="absolute -top-0.5 -right-1.5 w-2.5 h-2.5 rounded-full bg-[#B91C3C] ring-2 ring-white animate-pulse" />
            )}
          </div>
          <span
            className={`text-[11px] mt-0.5 leading-tight ${
              activeTab === "bank" ? "text-[#1C1917] font-extrabold" : "text-[#78716C] font-medium"
            }`}
          >
            {t.tabBank}
          </span>
        </button>
      </nav>
    </div>
  );
};
