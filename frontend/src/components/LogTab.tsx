import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  CloudOff,
  Edit3,
  FileText,
  IndianRupee,
  Mic,
  MicOff,
  MousePointer2,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Share2,
  Trash2,
  Users,
  Volume2,
  Wrench,
  X,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import {
  DuesResponse,
  LanguageCode,
  LedgerEntry,
  LedgerItemDraft,
  MicState,
  OfflineQueuedTranscript,
  TabId,
  VoiceParseResponse,
  WorkCard,
  WorkCardCreate,
} from "../types";
import {
  formatDayBadge,
  formatINR,
  formatPayoutMeta,
  formatRelativeDateTime,
  getTradeMeta,
  localizeLedgerNote,
} from "../utils/format";
import { AudioCoachingHint } from "../utils/audioMeter";
import { DemoRole } from "../hooks/useVoice";
import { TradeIcon } from "../utils/tradeIcons";

interface LogTabProps {
  language: LanguageCode;
  workCards: WorkCard[];
  ledgerEntries: LedgerEntry[];
  dues: DuesResponse | null;
  pendingParse: VoiceParseResponse | null;
  offlineQueue: OfflineQueuedTranscript[];
  isOffline: boolean;
  micState?: MicState;
  demoRole?: DemoRole;
  hearingLocale?: string;
  isProcessing?: boolean;
  todayAttendanceKeys: string[];
  confirmedText?: string;
  interimText?: string;
  silenceRemainingMs?: number;
  silenceTotalMs?: number;
  micLevels?: number[];
  audioCoachingHint?: AudioCoachingHint;
  highlightSnapshot?: boolean;
  focusRepairSignal?: number;
  promptSuggestionsSignal?: number;
  demoConfirmAnimating?: boolean;
  onQuickLogDay: (card: WorkCard) => void;
  onConfirm: (items: LedgerItemDraft[], workCard?: WorkCardCreate | null) => Promise<boolean | void>;
  onDismissPending: () => void;
  onSelectQueryCandidate?: (cardId: number, clientName: string, amount: number) => void;
  onOpenDueClient?: (cardId: number) => void;
  onSpeak: (text: string) => void;
  onSyncOfflineQueue: () => void;
  onRetrySpeak: () => void;
  onStopListening?: () => void;
  onCancelListening?: () => void;
  onToggleHearingLocale?: () => void;
  onSkipDemo?: () => void;
  onRunPromptText?: (text: string) => void;
  onReParseQuote?: (editedText: string) => void;
  onDeleteEntry?: (entryId: number) => Promise<void>;
  onNavigateTab: (tab: TabId) => void;
}

const WAVE_DELAYS = [0, 0.15, 0.3, 0.08, 0.4, 0.22, 0.1, 0.35, 0.18];
const REPAIR_CHIPS = [-100, 100, 500];

export const LogTab: React.FC<LogTabProps> = ({
  language,
  workCards,
  ledgerEntries,
  dues,
  pendingParse,
  offlineQueue,
  isOffline,
  micState = "idle",
  demoRole = null,
  hearingLocale = "en-IN",
  isProcessing = false,
  todayAttendanceKeys,
  confirmedText = "",
  interimText = "",
  silenceRemainingMs = 3000,
  silenceTotalMs = 3000,
  micLevels = [0.22, 0.34, 0.45, 0.28, 0.52, 0.36, 0.26, 0.42, 0.3],
  audioCoachingHint = null,
  highlightSnapshot = false,
  focusRepairSignal = 0,
  promptSuggestionsSignal = 0,
  demoConfirmAnimating = false,
  onQuickLogDay,
  onConfirm,
  onDismissPending,
  onSelectQueryCandidate,
  onOpenDueClient,
  onSpeak,
  onSyncOfflineQueue,
  onRetrySpeak,
  onStopListening,
  onCancelListening,
  onToggleHearingLocale,
  onSkipDemo,
  onRunPromptText,
  onReParseQuote,
  onDeleteEntry,
  onNavigateTab,
}) => {
  const t = TRANSLATIONS[language];
  const [activeLogSection, setActiveLogSection] = useState<"workCards" | "dailyLogs">("workCards");
  const [showQuickPromptSuggestions, setShowQuickPromptSuggestions] = useState(false);
  const [selectedFilterCardId, setSelectedFilterCardId] = useState<number | null>(null);
  const [selectedLedgerEntry, setSelectedLedgerEntry] = useState<LedgerEntry | null>(null);
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(false);
  const [deletingEntry, setDeletingEntry] = useState(false);
  const [draftItems, setDraftItems] = useState<LedgerItemDraft[]>([]);
  const [draftCard, setDraftCard] = useState<WorkCardCreate | null>(null);
  const [editingDraft, setEditingDraft] = useState(false);
  const [editingQuote, setEditingQuote] = useState(false);
  const [quoteInput, setQuoteInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const repairContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (promptSuggestionsSignal <= 0) return;
    setShowQuickPromptSuggestions(true);
    const timer = window.setTimeout(() => setShowQuickPromptSuggestions(false), 6500);
    return () => window.clearTimeout(timer);
  }, [promptSuggestionsSignal]);

  useEffect(() => {
    if (micState === "processing") setShowQuickPromptSuggestions(false);
  }, [micState]);

  useEffect(() => {
    if (focusRepairSignal > 0 && pendingParse?.status === "parsed") {
      setEditingDraft(true);
      window.setTimeout(() => {
        const el = repairContainerRef.current?.querySelector<HTMLElement>("input, select");
        el?.focus();
      }, 60);
    }
  }, [focusRepairSignal, pendingParse]);

  useEffect(() => {
    if (!pendingParse || pendingParse.status === "needs_disambiguation") {
      setDraftItems([]);
      setDraftCard(null);
      setEditingDraft(false);
      return;
    }
    setDraftItems(pendingParse.items ? pendingParse.items.map((i) => ({ ...i })) : []);
    setDraftCard(pendingParse.work_card_draft ? { ...pendingParse.work_card_draft } : null);
    setEditingDraft(Boolean(pendingParse.uncertain_field));
    setEditingQuote(false);
    setQuoteInput(pendingParse.raw_transcript || pendingParse.normalized_transcript || "");
  }, [pendingParse]);

  const duesByCardId = useMemo(() => {
    const map = new Map<number, number>();
    dues?.clients.forEach((c) => map.set(c.card_id, c.net_pending));
    return map;
  }, [dues]);

  const totals = useMemo(() => {
    if (!dues) {
      return { pending: 0, earned: 0, parts: 0, advances: 0 };
    }
    return dues.clients.reduce(
      (acc, c) => {
        acc.pending += Math.max(0, c.net_pending);
        acc.earned += c.total_earnings;
        acc.parts += c.total_parts;
        acc.advances += c.total_advances;
        return acc;
      },
      { pending: 0, earned: 0, parts: 0, advances: 0 }
    );
  }, [dues]);

  const handleSpeakBalance = () => {
    const intro = "मैंने आपका कुल हिसाब जोड़ लिया है।";
    const msg =
      language === "hi" || language === "hinglish"
        ? `${intro} कुल बकाया ₹${Math.round(totals.pending)} लेना है। इसमें ₹${Math.round(
            totals.earned
          )} की कमाई, ₹${Math.round(totals.parts)} का सामान, और ₹${Math.round(
            totals.advances
          )} की खर्ची शामिल है।`
        : `Your total pending balance is ₹${Math.round(
            totals.pending
          )}, with ₹${Math.round(totals.earned)} earned, ₹${Math.round(
            totals.parts
          )} in parts, minus ₹${Math.round(totals.advances)} advance.`;
    onSpeak(msg);
  };

  const handleSelectCandidate = (candidateCardId: number) => {
    if (!pendingParse) return;
    const candidate = pendingParse.candidates.find((c) => c.card_id === candidateCardId);
    if (!candidate) return;
    if (pendingParse.intent === "query" && onSelectQueryCandidate) {
      onSelectQueryCandidate(candidate.card_id, candidate.client_name, candidate.net_balance_preview);
      return;
    }
    setDraftItems(candidate.items.map((i) => ({ ...i })));
    setEditingDraft(false);
    onSpeak(
      `${candidate.client_name}. Net ₹${Math.round(candidate.net_balance_preview)}. ${t.pleaseConfirmTitle}?`
    );
  };

  const handleSingleSlotAmountChange = (idx: number, val: string) => {
    const num = parseFloat(val);
    setDraftItems((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              amount: Number.isNaN(num) ? 0 : Math.max(0, num),
              uncertain: false,
            }
          : item
      )
    );
  };

  const handleChipAdjustAmount = (idx: number, delta: number) => {
    setDraftItems((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              amount: Math.max(0, Math.round((item.amount || 0) + delta)),
              uncertain: false,
            }
          : item
      )
    );
  };

  const handleSingleSlotClientChange = (cardIdStr: string) => {
    const cardId = Number(cardIdStr);
    const card = workCards.find((c) => c.id === cardId);
    if (!card) return;
    setDraftItems((prev) =>
      prev.map((item) => {
        const updatedAmt =
          item.entry_type === "earning" && item.days && card.daily_rate > 0
            ? Math.round(item.days * card.daily_rate)
            : item.amount;
        return {
          ...item,
          card_id: card.id,
          client_name: card.client_name,
          amount: updatedAmt,
          uncertain: false,
        };
      })
    );
  };

  const computeDraftNet = (items: LedgerItemDraft[]) =>
    items.reduce((acc, it) => {
      if (it.entry_type === "earning" || it.entry_type === "parts") return acc + it.amount;
      return acc - it.amount;
    }, 0);

  const handleCycleEntryType = (idx: number) => {
    const order: LedgerItemDraft["entry_type"][] = ["earning", "advance", "parts", "payment"];
    setDraftItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const nextType = order[(order.indexOf(item.entry_type) + 1) % order.length];
        return { ...item, entry_type: nextType };
      })
    );
  };

  const handleConfirmClick = async () => {
    setSubmitting(true);
    try {
      await onConfirm(draftItems, draftCard);
    } finally {
      setSubmitting(false);
    }
  };

  const handleShareCardSummary = (e: React.MouseEvent, card: WorkCard) => {
    e.stopPropagation();
    const pending = duesByCardId.get(card.id) ?? 0;
    const tradeMeta = getTradeMeta(card.trade, language);
    const text = `Namaste ${card.client_name}, ShramVani (${tradeMeta.label}): ${t.rateLabel} ${formatINR(
      card.daily_rate
    )}/${t.perDayUnit}. ${t.netPendingDueLabel}: ${formatINR(pending)}.`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const filteredEntries = selectedFilterCardId
    ? ledgerEntries.filter((e) => e.card_id === selectedFilterCardId)
    : ledgerEntries;

  const groupedEntries = useMemo(() => {
    const groups: { dateGroup: string; items: { entry: LedgerEntry; timeLabel: string }[] }[] = [];
    for (const entry of filteredEntries) {
      const { dateGroup, timeLabel } = formatRelativeDateTime(entry.created_at, language);
      const last = groups[groups.length - 1];
      if (last && last.dateGroup === dateGroup) {
        last.items.push({ entry, timeLabel });
      } else {
        groups.push({ dateGroup, items: [{ entry, timeLabel }] });
      }
    }
    return groups;
  }, [filteredEntries, language]);

  const isQueryAnswer = pendingParse?.intent === "query" && pendingParse?.status === "query";

  const isDisambiguating =
    pendingParse?.status === "needs_disambiguation" &&
    pendingParse.candidates.length > 0 &&
    draftItems.length === 0;

  const showConfirmationGate =
    pendingParse &&
    pendingParse.status !== "noise_retry" &&
    !isQueryAnswer &&
    (draftCard !== null || draftItems.length > 0) &&
    !isDisambiguating;

  const quickPromptChips = useMemo(() => (t.voiceHintsLog || []).slice(0, 3), [t.voiceHintsLog]);

  const pendingClientsCount = useMemo(() => {
    if (!dues) return 0;
    return dues.clients.filter((c) => c.net_pending > 0).length;
  }, [dues]);

  return (
    <div className="space-y-3.5">
      {/* 1. Split White Snapshot Card + Mini Math Strip + 1-Tap Listen Full Balance */}
      <section
        data-tour="snapshot"
        className={`rounded-[16px] bg-white border p-4 transition-colors ${
          highlightSnapshot ? "border-[#16A34A] bg-[#F0FDF4]/60" : "border-[#E2E8F0]"
        }`}
      >
        <div className="grid grid-cols-[1fr_1px_1fr] items-center gap-3.5">
          <div className="min-w-0">
            <div className="text-[12px] font-medium text-[#64748B] truncate">
              {t.badgeEarned}
            </div>
            <div className="text-[22px] leading-tight font-bold tracking-tight tabular-nums whitespace-nowrap text-[#16A34A] mt-0.5">
              {formatINR(totals.earned)}
            </div>
          </div>

          <div className="w-px h-9 bg-[#E2E8F0]" />

          <button
            type="button"
            onClick={() => onNavigateTab("dues")}
            className="min-w-0 text-left group"
          >
            <div className="text-[12px] font-medium text-[#64748B] group-hover:text-[#1D4ED8] flex items-center justify-between gap-1 transition-colors">
              <span className="truncate">{t.totalPendingLabel}</span>
              <ArrowRight className="w-3 h-3 text-[#94A3B8] group-hover:text-[#1D4ED8] shrink-0" />
            </div>
            <div className="text-[22px] leading-tight font-bold tracking-tight tabular-nums whitespace-nowrap text-[#D97706] mt-0.5">
              {pendingClientsCount > 0
                ? `${pendingClientsCount} (${formatINR(totals.pending)})`
                : formatINR(totals.pending)}
            </div>
          </button>
        </div>

        <div className="mt-2.5 pt-2 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
          <div className="text-[11px] font-medium text-[#64748B] tabular-nums flex items-center gap-1.5 flex-wrap">
            <span>
              {t.badgeParts}{" "}
              <strong className="text-[#1D4ED8] whitespace-nowrap">+{formatINR(totals.parts)}</strong>
            </span>
            <span className="text-[#CBD5E1]">·</span>
            <span>
              {t.badgeAdvance}{" "}
              <strong className="text-[#DC2626] whitespace-nowrap">
                -{formatINR(totals.advances)}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleSpeakBalance}
            aria-label={t.speakBalanceBtn}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[11px] font-bold shrink-0 transition-colors"
          >
            <Volume2 className="w-3 h-3" />
            <span>{t.speakBalanceBtn}</span>
          </button>
        </div>
      </section>

      {/* Reassuring Processing Status Copy */}
      {isProcessing && (
        <section className="rounded-[16px] bg-[#EFF6FF] border border-[#BFDBFE] p-4 flex items-center gap-3 animate-slideUp">
          <span className="w-3 h-3 rounded-full bg-[#1D4ED8] animate-ping shrink-0" />
          <p className="text-[14px] font-semibold text-[#1E40AF]">
            {t.statusCalculatingCopy}
          </p>
        </section>
      )}

      {showQuickPromptSuggestions && micState !== "processing" && onRunPromptText && (
        <section className="rounded-[16px] bg-white border border-[#BFDBFE] p-3 space-y-2 animate-slideUp shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#1D4ED8]">
            {t.handsFreeEyebrow}
          </div>
          {quickPromptChips.map((promptText, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (micState === "listening") onCancelListening?.();
                setShowQuickPromptSuggestions(false);
                onRunPromptText(promptText);
              }}
              className="w-full min-h-10 px-3 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] flex items-center gap-2.5 text-left text-xs font-medium text-[#0F172A]"
            >
              <span className="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
                {idx === 0 ? <Mic className="w-3.5 h-3.5" /> : idx === 1 ? <FileText className="w-3.5 h-3.5" /> : <IndianRupee className="w-3.5 h-3.5" />}
              </span>
              <span className="line-clamp-2 leading-snug">“{promptText}”</span>
            </button>
          ))}
        </section>
      )}

      {/* Electric Teal Dedicated Listening Stage (28px Live Transcript + 9-Bar Waveform) */}
      {micState === "listening" && (
        <section
          className={`rounded-[16px] bg-white border p-5 text-center space-y-5 animate-slideUp ${
            "border-[#99F6E4]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            {demoRole === "worker" ? (
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F0FDFA] text-[#0D9488] border border-[#99F6E4] text-xs font-extrabold">
                <span className="w-2 h-2 rounded-full bg-[#0D9488] animate-blinkDot" />
                <span>{language === "en" ? "🎙️ Worker speaking" : "🎙️ कारीगर बोल रहा है"}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F0FDFA] text-[#0D9488] border border-[#99F6E4] text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-[#0D9488] animate-blinkDot" />
                <span>{t.listeningStageTitle}</span>
              </span>
            )}
            <span className="px-2.5 py-1 rounded-full bg-[#F1F5F9] text-[11px] font-bold text-[#0F766E] tabular-nums">
              {(silenceRemainingMs / 1000).toFixed(1)}s
            </span>
          </div>

          {demoRole !== "worker" && onToggleHearingLocale && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={onToggleHearingLocale}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[11px] font-bold text-[#1D4ED8] transition-colors"
              >
                <span>
                  {language === "hi"
                    ? `सुनने की भाषा: ${hearingLocale === "hi-IN" ? "हिन्दी" : "English"} ⇄`
                    : `Hearing: ${hearingLocale} ⇄ ${hearingLocale === "hi-IN" ? "en-IN" : "hi-IN"}`}
                </span>
              </button>
            </div>
          )}

          <div className="min-h-[96px] flex items-center justify-center px-2">
            <p className="text-[26px] sm:text-[28px] leading-snug tracking-tight break-words">
              {confirmedText || interimText ? (
                <>
                  {confirmedText && (
                    <span className="font-semibold text-[#0F172A]">{confirmedText}</span>
                  )}
                  {confirmedText && interimText && " "}
                  {interimText && (
                    <span className="font-medium text-[#64748B]">{interimText}</span>
                  )}
                </>
              ) : (
                <span className="font-semibold text-[#64748B]">{t.micListening}</span>
              )}
              <span className="inline-block w-[2.5px] h-[26px] bg-[#0D9488] align-text-bottom ml-1 rounded-full animate-cursorBlink" />
            </p>
          </div>

          {/* Live Microphone Waveform + Smart Coaching Hint */}
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-1.5 h-11" aria-hidden="true">
              {(micLevels.length === 9 ? micLevels : WAVE_DELAYS).map((val, i) => {
                const pct =
                  micLevels.length === 9
                    ? Math.max(22, Math.min(100, Math.round(val * 100)))
                    : 40;
                return (
                  <span
                    key={i}
                    className="w-[3.5px] rounded-full bg-[#0D9488] transition-[height] duration-75"
                    style={{ height: `${pct}%` }}
                  />
                );
              })}
            </div>

            {audioCoachingHint && (
              <div className="text-[11.5px] font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] rounded-full px-3 py-1 inline-block">
                {audioCoachingHint === "whisper"
                  ? language === "en"
                    ? "Speak a little closer to the mic"
                    : "माइक के थोड़ा पास बोलिए"
                  : language === "en"
                  ? "Noisy area — speak clearly or tap '+1 Day'"
                  : "शोर ज़्यादा है — साफ बोलिए या '+1 दिन' दबाएं"}
              </div>
            )}

            <div className="h-1 w-full rounded-full bg-[#CCFBF1] overflow-hidden">
              <div
                className="h-full bg-[#0D9488] transition-all duration-100"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (silenceRemainingMs / Math.max(1000, silenceTotalMs)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            {demoRole === "worker" && onSkipDemo ? (
              <button
                type="button"
                onClick={onSkipDemo}
                className="w-full h-11 px-4 rounded-[14px] bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-extrabold transition-colors"
              >
                Skip / Mute Demo Audio
              </button>
            ) : (
              <>
                {onCancelListening && (
                  <button
                    type="button"
                    onClick={onCancelListening}
                    className="h-11 px-4 rounded-[14px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] text-xs font-bold transition-colors"
                  >
                    {t.cancel}
                  </button>
                )}
                {onStopListening && (
                  <button
                    type="button"
                    onClick={onStopListening}
                    className="flex-1 h-11 px-4 rounded-[14px] bg-[#F0FDFA] hover:bg-[#CCFBF1] border border-[#99F6E4] text-[#0D9488] text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>{t.doneSpeakingBtn}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {/* Offline Queue Banner */}
      {offlineQueue.length > 0 && (
        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-3 space-y-2 animate-slideUp">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[#92400E]">
              <CloudOff className="w-4 h-4 text-[#D97706] shrink-0" />
              <span>
                {t.offlinePendingSync} ({offlineQueue.length})
              </span>
            </span>
            {!isOffline && (
              <button
                type="button"
                onClick={onSyncOfflineQueue}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#D97706] text-white text-xs font-bold"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{t.syncNowBtn}</span>
              </button>
            )}
          </div>
          <div className="space-y-1">
            {offlineQueue.map((q) => (
              <div
                key={q.id}
                className="bg-white rounded-xl px-3 py-1.5 border border-[#FDE68A] flex items-center justify-between gap-2"
              >
                <span className="text-xs text-[#0F172A] font-medium truncate">
                  "{q.transcript}"
                </span>
                <span className="shrink-0 text-[10px] font-bold text-[#92400E]">{q.createdAt}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Noise Retry Banner */}
      {pendingParse?.status === "noise_retry" && (
        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5 animate-slideUp">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-white border border-[#FDE68A] flex items-center justify-center shrink-0">
              <MicOff className="w-4.5 h-4.5 text-[#D97706]" />
            </div>
            <div className="flex-1">
              <p className="font-bold text-xs text-[#0F172A] leading-relaxed">
                {pendingParse.readback_text}
              </p>
              {(pendingParse.raw_transcript || pendingParse.normalized_transcript) && (
                <div className="mt-2 rounded-xl bg-white border border-[#FDE68A] px-2.5 py-1.5 text-[11.5px] text-[#475569]">
                  {editingQuote && onReParseQuote ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!quoteInput.trim()) return;
                        setEditingQuote(false);
                        onReParseQuote(quoteInput.trim());
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={quoteInput}
                        onChange={(e) => setQuoteInput(e.target.value)}
                        className="flex-1 bg-[#F8FAFC] border border-[#1D4ED8] rounded-lg px-2 py-1 text-xs font-semibold text-[#0F172A] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-lg bg-[#1D4ED8] text-white text-[10.5px] font-bold shrink-0"
                      >
                        {t.confirm}
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 truncate">
                        <span className="font-bold text-[#64748B] mr-1">{t.heardQuoteLabel}:</span>
                        <span className="italic text-[#0F172A]">
                          “{pendingParse.raw_transcript || pendingParse.normalized_transcript}”
                        </span>
                      </div>
                      {onReParseQuote && (
                        <button
                          type="button"
                          onClick={() => {
                            setQuoteInput(
                              pendingParse.raw_transcript || pendingParse.normalized_transcript || ""
                            );
                            setEditingQuote(true);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10.5px] font-bold shrink-0"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{t.edit}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRetrySpeak}
                  className="px-3.5 py-1.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-bold"
                >
                  {t.tryAgainSpeak}
                </button>
                <button
                  type="button"
                  onClick={onDismissPending}
                  className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#475569]"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate Client Disambiguation Gate */}
      {isDisambiguating && pendingParse && (
        <div className="rounded-2xl border border-[#D97706] bg-[#FFFBEB] p-3.5 space-y-2.5 animate-slideUp">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white text-[#D97706] text-[11px] font-extrabold border border-[#FDE68A]">
                <Users className="w-3.5 h-3.5" />
                {t.disambiguateTitle}
              </span>
              <p className="text-xs font-bold text-[#0F172A] mt-1.5 leading-relaxed">
                {pendingParse.readback_text}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSpeak(pendingParse.speech_text || pendingParse.readback_text)}
              className="w-8 h-8 rounded-full bg-white border border-[#FDE68A] text-[#D97706] flex items-center justify-center shrink-0"
              aria-label={t.listenAloud}
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            {pendingParse.candidates.map((cand) => {
              const tradeMeta = getTradeMeta(cand.trade, language);
              return (
                <button
                  key={cand.card_id}
                  type="button"
                  onClick={() => handleSelectCandidate(cand.card_id)}
                  className="w-full min-h-[58px] text-left p-2.5 rounded-xl border border-[#E2E8F0] hover:border-[#1D4ED8] bg-white flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tradeMeta.iconBg} ${tradeMeta.iconText}`}
                    >
                      <TradeIcon iconKey={tradeMeta.iconKey} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-[15px] text-[#0F172A] truncate">
                        {cand.client_name}
                      </div>
                      <div className="text-[12px] text-[#64748B] tabular-nums">
                        {tradeMeta.label} · {formatINR(cand.daily_rate)}/{t.perDayUnit}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold text-[#16A34A] tabular-nums whitespace-nowrap">
                      +{formatINR(cand.net_balance_preview)}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                  </div>
                </button>
              );
            })}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onDismissPending}
              className="text-xs font-semibold text-[#64748B] px-2 py-0.5"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      )}

      {/* Voice Answer Card (Balance / Summary Queries) */}
      {isQueryAnswer && pendingParse && (
        <section className="rounded-[16px] bg-white border border-[#BFDBFE] p-4 space-y-3 animate-slideUp">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10.5px] font-bold uppercase tracking-wider">
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t.voiceAnswerTitle}</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Listen"
                onClick={() => onSpeak(pendingParse.speech_text || pendingParse.readback_text)}
                className="w-8 h-8 rounded-full bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center"
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={t.cancel}
                onClick={onDismissPending}
                className="w-8 h-8 rounded-full bg-[#F1F5F9] text-[#475569] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[#0F172A] leading-snug">
              {pendingParse.summary_text || pendingParse.readback_text}
            </p>
            <span className="text-[24px] font-bold text-[#1D4ED8] tabular-nums whitespace-nowrap shrink-0">
              {formatINR(pendingParse.query_amount ?? pendingParse.net_balance_preview)}
            </span>
          </div>

          {pendingParse.card_id && (
            <button
              type="button"
              onClick={() => {
                const cid = pendingParse.card_id!;
                onDismissPending();
                if (onOpenDueClient) onOpenDueClient(cid);
                else onNavigateTab("dues");
              }}
              className="w-full h-11 px-4 rounded-[12px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>{t.openInDuesBtn}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </section>
      )}

      {/* Elevated Confirmation Gate with Self-Correction Diff & Thumb Repair Chips */}
      {showConfirmationGate && (
        <div
          ref={repairContainerRef}
          className={`rounded-[16px] bg-white border overflow-hidden animate-slideUp ${
            pendingParse?.uncertain_field ? "border-[#D97706]" : "border-[#E2E8F0]"
          }`}
        >
          <div className="h-1 bg-gradient-to-r from-[#1D4ED8] via-[#0D9488] to-[#16A34A]" />

          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F0FDF4] text-[#16A34A] text-[10.5px] font-bold uppercase tracking-wider border border-[#BBF7D0]">
                  <Check className="w-3 h-3" />
                  {t.pleaseConfirmTitle}
                </span>
                {(pendingParse?.confidence ?? 0.9) >= 0.85 ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F0FDFA] text-[#0D9488] text-[10.5px] font-bold border border-[#99F6E4]">
                    <CheckCircle2 className="w-3 h-3" />
                    {t.heardClearlyLabel}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] text-[10px] font-bold">
                    {t.sayYesHint}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (pendingParse) onSpeak(pendingParse.speech_text || pendingParse.readback_text);
                }}
                className="w-8 h-8 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center shrink-0"
                aria-label="Listen"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            {(pendingParse?.raw_transcript || pendingParse?.normalized_transcript) && (
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-[11.5px] text-[#475569] leading-snug">
                {editingQuote && onReParseQuote ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!quoteInput.trim()) return;
                      setEditingQuote(false);
                      onReParseQuote(quoteInput.trim());
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={quoteInput}
                      onChange={(e) => setQuoteInput(e.target.value)}
                      className="flex-1 bg-white border border-[#1D4ED8] rounded-lg px-2 py-1 text-xs font-semibold text-[#0F172A] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-lg bg-[#1D4ED8] text-white text-[10.5px] font-bold shrink-0"
                    >
                      {t.confirm}
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-bold text-[#64748B] mr-1">{t.heardQuoteLabel}:</span>
                      <span className="italic text-[#0F172A]">
                        “{pendingParse.raw_transcript || pendingParse.normalized_transcript}”
                      </span>
                    </div>
                    {onReParseQuote && (
                      <button
                        type="button"
                        aria-label={t.edit}
                        onClick={() => {
                          setQuoteInput(
                            pendingParse.raw_transcript || pendingParse.normalized_transcript || ""
                          );
                          setEditingQuote(true);
                        }}
                        className="p-1 rounded-full hover:bg-[#E2E8F0]/70 text-[#64748B] hover:text-[#1D4ED8] shrink-0"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {pendingParse?.corrections && pendingParse.corrections.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {pendingParse.corrections.map((corr, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] text-[10.5px] font-bold tabular-nums whitespace-nowrap"
                  >
                    <span className="line-through opacity-65">{formatINR(corr.original)}</span>
                    <span>→</span>
                    <span>{formatINR(corr.corrected)}</span>
                    <span>· {t.correctionAppliedLabel}</span>
                  </span>
                ))}
              </div>
            )}

            <div className="py-2.5 border-y border-[#E2E8F0] space-y-1">
              {draftItems.length > 0 && (
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#64748B]">
                    {t.netPendingDueLabel}
                  </span>
                  <span className="text-[28px] leading-none font-bold text-[#0F172A] tabular-nums whitespace-nowrap shrink-0 tracking-tight">
                    {formatINR(computeDraftNet(draftItems))}
                  </span>
                </div>
              )}
              <p className="text-xs font-medium text-[#475569] leading-relaxed">
                {pendingParse?.readback_text}
              </p>
            </div>

            {draftCard &&
              (() => {
                const tradeMeta = getTradeMeta(draftCard.trade, language);
                return (
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tradeMeta.iconBg} ${tradeMeta.iconText}`}
                      >
                        <TradeIcon iconKey={tradeMeta.iconKey} className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-[15px] text-[#0F172A] flex items-center gap-1.5 truncate">
                          <PlusCircle className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                          <span className="truncate">{draftCard.client_name}</span>
                        </div>
                        <span className="text-[11px] font-medium text-[#64748B]">
                          {tradeMeta.label} ·{" "}
                          {formatPayoutMeta(draftCard.payout_cycle, draftCard.leave_rule, language)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div
                        className={`p-2 rounded-xl border ${
                          pendingParse?.uncertain_field === "amount"
                            ? "bg-[#FFFBEB] border-[#D97706]"
                            : "bg-white border-[#E2E8F0]"
                        }`}
                      >
                        <div className="text-[10px] font-semibold text-[#64748B]">
                          {t.rateLabel} / {t.perDayUnit}
                        </div>
                        {editingDraft || pendingParse?.uncertain_field === "amount" ? (
                          <input
                            type="number"
                            value={draftCard.daily_rate}
                            onChange={(e) =>
                              setDraftCard({
                                ...draftCard,
                                daily_rate: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full font-bold text-sm text-[#0F172A] bg-transparent focus:outline-none mt-0.5 tabular-nums"
                          />
                        ) : (
                          <div className="font-bold text-[#0F172A] text-sm tabular-nums mt-0.5">
                            {formatINR(draftCard.daily_rate)} / {t.perDayUnit}
                          </div>
                        )}
                      </div>

                      <div className="p-2 rounded-xl bg-white border border-[#E2E8F0]">
                        <div className="text-[#64748B] text-[10px] font-semibold">
                          {t.payoutLabel}
                        </div>
                        <div className="font-bold text-[#0F172A] truncate mt-0.5">
                          {formatPayoutMeta(draftCard.payout_cycle, draftCard.leave_rule, language)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

            {draftItems.length > 0 && (
              <div className="space-y-2">
                {pendingParse?.uncertain_field === "client" && (
                  <div className="p-2.5 rounded-xl bg-[#FFFBEB] border border-[#D97706]">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-[#D97706]">
                        {t.disambiguateTitle}
                      </label>
                      <span className="px-2 py-0.5 rounded-full bg-white text-[#D97706] text-[10px] font-bold">
                        {t.tapToFixLabel}
                      </span>
                    </div>
                    <select
                      value={draftItems[0]?.card_id || ""}
                      onChange={(e) => handleSingleSlotClientChange(e.target.value)}
                      className="w-full rounded-xl border border-[#FDE68A] bg-white px-2.5 py-1.5 text-sm font-bold text-[#0F172A]"
                    >
                      <option value="">{t.selectWorkCardOption}</option>
                      {workCards.map((wc) => (
                        <option key={wc.id} value={wc.id}>
                          {wc.client_name} ({getTradeMeta(wc.trade, language).label} ·{" "}
                          {formatINR(wc.daily_rate)}/{t.perDayUnit})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {draftItems.map((item, idx) => {
                  const isAmtUncertain =
                    item.uncertain && pendingParse?.uncertain_field === "amount";
                  const isEarning = item.entry_type === "earning";
                  const isAdvance = item.entry_type === "advance";
                  const isPayment = item.entry_type === "payment";

                  const rowCls = isEarning
                    ? "bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]"
                    : isAdvance
                    ? "bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]"
                    : isPayment
                    ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]"
                    : "bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]";

                  const sign = isAdvance || isPayment ? "-" : "+";
                  const badgeLabel = isEarning
                    ? t.badgeEarned
                    : isAdvance
                    ? t.badgeAdvance
                    : isPayment
                    ? language === "hi"
                      ? "भुगतान"
                      : "Payment"
                    : t.badgeParts;

                  return (
                    <div key={idx} className={`rounded-xl border p-2.5 space-y-2 ${rowCls}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCycleEntryType(idx)}
                              title={t.tapToFixLabel}
                              className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white border border-current/20 hover:scale-105 active:scale-95 transition-transform"
                            >
                              {isEarning ? (
                                <ArrowUpRight className="w-3 h-3" />
                              ) : isAdvance || isPayment ? (
                                <ArrowDownLeft className="w-3 h-3" />
                              ) : (
                                <Wrench className="w-3 h-3" />
                              )}
                              {badgeLabel}
                            </button>
                            <span className="text-[14px] font-semibold text-[#0F172A] truncate">
                              {item.client_name || "—"}
                            </span>
                          </div>
                          <div className="text-xs opacity-90 truncate mt-0.5 font-medium">
                            {localizeLedgerNote(item.note, language)}
                          </div>
                        </div>

                        <div
                          className={`shrink-0 rounded-xl px-2.5 py-1 ${
                            isAmtUncertain
                              ? "bg-[#FFFBEB] border-2 border-[#D97706]"
                              : "bg-white/95"
                          }`}
                        >
                          {editingDraft || isAmtUncertain ? (
                            <div className="flex items-center gap-0.5 tabular-nums">
                              <span className="text-xs font-bold">{sign}₹</span>
                              <input
                                type="number"
                                value={item.amount}
                                onChange={(e) => handleSingleSlotAmountChange(idx, e.target.value)}
                                className="w-16 text-right font-extrabold text-sm bg-transparent focus:outline-none text-[#0F172A]"
                              />
                            </div>
                          ) : (
                            <span className="text-[16px] font-bold tabular-nums whitespace-nowrap">
                              {sign}
                              {formatINR(item.amount)}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Thumb-Friendly Repair Chips */}
                      <div className="flex items-center gap-1.5">
                        {REPAIR_CHIPS.map((delta) => (
                          <button
                            key={delta}
                            type="button"
                            onClick={() => handleChipAdjustAmount(idx, delta)}
                            className="flex-1 h-7 rounded-full bg-white hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[11px] font-bold text-[#0F172A] tabular-nums transition-colors"
                          >
                            {delta > 0 ? `+₹${delta}` : `-₹${Math.abs(delta)}`}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                data-demo-confirm="true"
                disabled={
                  submitting ||
                  (!draftCard && draftItems.length > 0 && draftItems.some((it) => !it.card_id))
                }
                onClick={handleConfirmClick}
                className={`relative w-full h-[50px] px-4 rounded-[14px] bg-[#16A34A] hover:bg-[#15803D] disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98] ${demoConfirmAnimating ? "demo-confirm-button" : ""}`}
              >
                <CheckCircle2 className="w-4.5 h-4.5" />
                <span>
                  {draftCard && draftItems.length > 0
                    ? language === "en"
                      ? `Save for ${draftCard.client_name}`
                      : `नया क्लाइंट जोड़ें व सेव करें (${draftCard.client_name})`
                    : t.confirmSaveBtn}
                </span>
                {demoConfirmAnimating && (
                  <span className="demo-confirm-pointer absolute right-9 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white text-[#1D4ED8] shadow-lg flex items-center justify-center pointer-events-none" aria-hidden="true">
                    <MousePointer2 className="w-5 h-5 fill-[#DBEAFE]" />
                  </span>
                )}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRetrySpeak}
                  className="flex-1 h-10 px-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-semibold text-xs flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#0D9488]" />
                  <span className="truncate">{t.retryVoiceBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditingDraft((e) => !e)}
                  className="h-10 px-3 rounded-[12px] bg-white border border-[#E2E8F0] text-[#475569] font-bold text-xs flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{t.edit}</span>
                </button>

                <button
                  type="button"
                  onClick={onDismissPending}
                  className="h-10 px-3 rounded-[12px] bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] font-bold text-xs flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t.cancel}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: WORK & LOG VIEW (Work Cards + Unified Ledger Sheet) */}
      {(micState === "idle" || micState === "speaking") &&
        !isProcessing &&
        !showConfirmationGate &&
        !isDisambiguating &&
        (
          <div data-tour="log-work" className="space-y-3.5 animate-slideUp">
            <div role="tablist" aria-label={language === "hi" ? "काम और खाते के अनुभाग" : "Work and account sections"} className="grid grid-cols-2 gap-1 rounded-[14px] bg-[#F1F5F9] p-1">
              <button
                type="button"
                role="tab"
                aria-selected={activeLogSection === "workCards"}
                onClick={() => setActiveLogSection("workCards")}
                className={`min-h-10 rounded-[11px] px-2 text-[11px] font-bold transition-colors ${activeLogSection === "workCards" ? "bg-white text-[#0F172A] shadow-sm" : "text-[#64748B]"}`}
              >
                {t.workCardsHeading}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeLogSection === "dailyLogs"}
                onClick={() => setActiveLogSection("dailyLogs")}
                className={`min-h-10 rounded-[11px] px-2 text-[11px] font-bold transition-colors ${activeLogSection === "dailyLogs" ? "bg-white text-[#0F172A] shadow-sm" : "text-[#64748B]"}`}
              >
                {t.recentLogsHeading}
              </button>
            </div>

            {activeLogSection === "workCards" && (
            <section>
              <div className="flex items-center justify-end mb-2">
                {selectedFilterCardId !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedFilterCardId(null)}
                    className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[11px] font-bold flex items-center gap-1"
                  >
                    <span>{t.allFilterLabel}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="space-y-2 pb-1">
                {workCards.map((card) => {
                  const active = selectedFilterCardId === card.id;
                  const tradeMeta = getTradeMeta(card.trade, language);
                  const pendingAmt = duesByCardId.get(card.id) ?? 0;
                  const attendanceDone = todayAttendanceKeys.includes(
                    `${card.client_name.trim().toLocaleLowerCase()}|${card.trade.trim().toLocaleLowerCase()}`
                  );
                  const payoutText = formatPayoutMeta(card.payout_cycle, card.leave_rule, language);

                  return (
                    <div
                      key={card.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedFilterCardId(active ? null : card.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedFilterCardId(active ? null : card.id);
                        }
                      }}
                      className={`w-full min-h-[86px] rounded-[16px] px-3 py-2 border transition-colors cursor-pointer flex flex-col justify-between ${
                        active
                          ? "bg-[#EFF6FF] border-[#1D4ED8]"
                          : "bg-white border-[#E2E8F0] hover:border-[#1D4ED8]/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${tradeMeta.iconBg} ${tradeMeta.iconText}`}
                          >
                            <TradeIcon iconKey={tradeMeta.iconKey} className="w-3.5 h-3.5" />
                          </div>
                          <span className="font-semibold text-[13.5px] text-[#0F172A] truncate">
                            {card.client_name}
                          </span>
                        </div>
                        {pendingAmt > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#D97706] text-[10px] font-bold tabular-nums whitespace-nowrap shrink-0">
                            {formatINR(pendingAmt)}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-[#F0FDF4] text-[#16A34A] text-[10px] font-bold shrink-0">
                            {t.clearShort}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-1">
                        <div className="min-w-0 text-[10.5px] truncate">
                          <span className="font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                            {formatINR(card.daily_rate)}/{t.perDayUnit}
                          </span>
                          <span className="text-[#64748B]"> · {payoutText.split(" • ")[0]}</span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label="Listen"
                            onClick={(e) => {
                              e.stopPropagation();
                              const cardMsg =
                                language === "en"
                                  ? `${card.client_name}, ₹${Math.round(
                                      card.daily_rate
                                    )} per day. ₹${Math.round(pendingAmt)} pending.`
                                  : `${card.client_name}, ₹${Math.round(
                                      card.daily_rate
                                    )} प्रति दिन। कुल ₹${Math.round(pendingAmt)} बाकी हैं।`;
                              onSpeak(cardMsg);
                            }}
                            className="w-6 h-6 rounded-full bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0"
                          >
                            <Volume2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isProcessing || attendanceDone}
                            title={attendanceDone ? t.quickDayDoneBtn : t.quickDayBtn}
                            aria-label={attendanceDone ? t.quickDayDoneBtn : t.quickDayBtn}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!attendanceDone) onQuickLogDay(card);
                            }}
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-bold whitespace-nowrap disabled:opacity-70 ${
                              attendanceDone
                                ? "bg-[#1D4ED8] border-[#1D4ED8] text-white"
                                : "bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]"
                            }`}
                          >
                            {attendanceDone ? t.quickDayDoneBtn : t.quickDayBtn}
                          </button>
                          <button
                            type="button"
                            aria-label={`Share ${card.client_name} on WhatsApp`}
                            onClick={(e) => handleShareCardSummary(e, card)}
                            className="w-6 h-6 rounded-full bg-[#F1F5F9] text-[#1D4ED8] flex items-center justify-center shrink-0"
                          >
                            <Share2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
            )}

            {activeLogSection === "dailyLogs" && (
            <section>
              <div className="space-y-3">
                {groupedEntries.map((group) => (
                  <div key={group.dateGroup} className="space-y-1">
                    <div className="text-[10.5px] font-bold text-[#64748B] uppercase tracking-wider px-1">
                      {group.dateGroup}
                    </div>

                    <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#E2E8F0] overflow-hidden">
                      {group.items.map(({ entry, timeLabel }) => {
                        const isEarning = entry.entry_type === "earning";
                        const isAdvance = entry.entry_type === "advance";
                        const isParts = entry.entry_type === "parts";

                        const leftStrip = isEarning
                          ? "bg-[#16A34A]"
                          : isAdvance
                          ? "bg-[#DC2626]"
                          : isParts
                          ? "bg-[#D97706]"
                          : "bg-[#1D4ED8]";

                        const pillCls = isEarning
                          ? "bg-[#DCFCE7] text-[#16A34A]"
                          : isAdvance
                          ? "bg-[#FEE2E2] text-[#DC2626]"
                          : isParts
                          ? "bg-[#FEF3C7] text-[#D97706]"
                          : "bg-[#DBEAFE] text-[#1D4ED8]";

                        const amountCls = isEarning
                          ? "text-[#16A34A]"
                          : isAdvance
                          ? "text-[#DC2626]"
                          : isParts
                          ? "text-[#D97706]"
                          : "text-[#1D4ED8]";

                        const sign = isAdvance || entry.entry_type === "payment" ? "-" : "+";
                        const badgeLabel = isEarning
                          ? t.badgeEarned
                          : isAdvance
                          ? t.badgeAdvance
                          : isParts
                          ? t.badgeParts
                          : t.badgePaid;

                        const dayBadge = isEarning ? formatDayBadge(entry.days, language) : null;

                        return (
                          <div
                            key={entry.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              setSelectedLedgerEntry(entry);
                              setConfirmDeleteStep(false);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedLedgerEntry(entry);
                                setConfirmDeleteStep(false);
                              }
                            }}
                            className="w-full text-left flex items-stretch hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                          >
                            <div className={`w-1 shrink-0 ${leftStrip}`} />

                            <div className="px-3 py-2.5 flex-1 flex items-center justify-between gap-2.5 min-w-0">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${pillCls}`}
                                  >
                                    {isEarning ? (
                                      <ArrowUpRight className="w-3 h-3" />
                                    ) : isAdvance ? (
                                      <ArrowDownLeft className="w-3 h-3" />
                                    ) : isParts ? (
                                      <Wrench className="w-3 h-3" />
                                    ) : (
                                      <CheckCircle2 className="w-3 h-3" />
                                    )}
                                    {badgeLabel}
                                  </span>
                                  <span className="font-semibold text-[15px] text-[#0F172A] truncate">
                                    {entry.client_name}
                                  </span>
                                  {dayBadge && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[9.5px] font-bold text-[#475569]">
                                      {dayBadge}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 mt-1 min-w-0">
                                  <span className="text-[12.5px] text-[#64748B] truncate leading-snug">
                                    {localizeLedgerNote(entry.note, language)}
                                  </span>
                                  {timeLabel && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#94A3B8] shrink-0">
                                      <Clock className="w-2.5 h-2.5" />
                                      {timeLabel}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`text-[18px] font-bold tabular-nums whitespace-nowrap shrink-0 ${amountCls}`}
                                >
                                  {sign}
                                  {formatINR(entry.amount)}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Listen"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSpeak(
                                      `${entry.client_name}, ₹${Math.round(
                                        entry.amount
                                      )}, ${localizeLedgerNote(entry.note, language)}`
                                    );
                                  }}
                                  className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0 transition-colors"
                                >
                                  <Volume2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {filteredEntries.length === 0 && (
                  <div className="text-center py-6 text-xs text-[#64748B] bg-white rounded-[16px] border border-dashed border-[#CBD5E1]">
                    {t.noEntriesMsg}
                  </div>
                )}
              </div>
            </section>
            )}
          </div>
        )}

      {/* Minimal Ledger Entry Action Sheet */}
      {selectedLedgerEntry && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-[2px] flex items-end justify-center p-3 no-print"
          onClick={() => {
            setSelectedLedgerEntry(null);
            setConfirmDeleteStep(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[384px] bg-white rounded-[24px] border border-[#E2E8F0] p-4 space-y-3 animate-slideUp"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#64748B] truncate">
                  {selectedLedgerEntry.client_name}
                </div>
                <div className="text-[22px] font-bold text-[#0F172A] tabular-nums whitespace-nowrap mt-0.5">
                  {selectedLedgerEntry.entry_type === "advance" ||
                  selectedLedgerEntry.entry_type === "payment"
                    ? "-"
                    : "+"}
                  {formatINR(selectedLedgerEntry.amount)}
                </div>
                <p className="text-xs text-[#475569] mt-0.5">
                  {localizeLedgerNote(selectedLedgerEntry.note, language)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedLedgerEntry(null);
                  setConfirmDeleteStep(false);
                }}
                aria-label={t.cancel}
                className="p-1.5 rounded-full bg-[#F1F5F9] text-[#475569] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onSpeak(
                    `${selectedLedgerEntry.client_name}, ₹${Math.round(
                      selectedLedgerEntry.amount
                    )}, ${localizeLedgerNote(selectedLedgerEntry.note, language)}`
                  );
                }}
                className="flex-1 h-11 px-3 rounded-[12px] bg-[#EFF6FF] text-[#1D4ED8] font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Volume2 className="w-4 h-4" />
                <span>{t.listenAloud}</span>
              </button>

              {onDeleteEntry && (
                <button
                  type="button"
                  disabled={deletingEntry}
                  onClick={async () => {
                    if (!confirmDeleteStep) {
                      setConfirmDeleteStep(true);
                      return;
                    }
                    setDeletingEntry(true);
                    try {
                      await onDeleteEntry(selectedLedgerEntry.id);
                      setSelectedLedgerEntry(null);
                      setConfirmDeleteStep(false);
                    } finally {
                      setDeletingEntry(false);
                    }
                  }}
                  className={`flex-1 h-11 px-3 rounded-[12px] font-bold text-xs flex items-center justify-center gap-1.5 ${
                    confirmDeleteStep
                      ? "bg-[#DC2626] text-white"
                      : "bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626]"
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{confirmDeleteStep ? t.confirmDeleteBtn : t.deleteEntryBtn}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
