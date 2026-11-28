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
  Pencil,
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
  WorkerProfile,
} from "../types";
import {
  formatDayBadge,
  formatINR,
  formatPayoutMeta,
  formatRelativeDateTime,
  formatShortDate,
  getGreetingByTime,
  getTradeMeta,
  localizeLedgerNote,
} from "../utils/format";
import { TradeIcon } from "../utils/tradeIcons";

interface LogTabProps {
  language: LanguageCode;
  workCards: WorkCard[];
  ledgerEntries: LedgerEntry[];
  dues: DuesResponse | null;
  pendingParse: VoiceParseResponse | null;
  offlineQueue: OfflineQueuedTranscript[];
  isOffline: boolean;
  workerProfile: WorkerProfile;
  micState?: MicState;
  interimText?: string;
  silenceRemainingMs?: number;
  highlightSnapshot?: boolean;
  isAutoConfirmListening?: boolean;
  focusRepairSignal?: number;
  onOpenProfileModal: () => void;
  onQuickLogDay: (card: WorkCard) => void;
  onConfirm: (items: LedgerItemDraft[], workCard?: WorkCardCreate | null) => Promise<void>;
  onDismissPending: () => void;
  onCancelAutoConfirm?: () => void;
  onSelectQueryCandidate?: (cardId: number, clientName: string, amount: number) => void;
  onOpenDueClient?: (cardId: number) => void;
  onSpeak: (text: string) => void;
  onSyncOfflineQueue: () => void;
  onRetrySpeak: () => void;
  onStopListening?: () => void;
  onCancelListening?: () => void;
  onRunPromptText?: (text: string) => void;
  onDeleteEntry?: (entryId: number) => Promise<void>;
  onNavigateTab: (tab: TabId) => void;
}

const WAVE_DELAYS = [0, 0.15, 0.3, 0.08, 0.4, 0.22, 0.1, 0.35, 0.18];

export const LogTab: React.FC<LogTabProps> = ({
  language,
  workCards,
  ledgerEntries,
  dues,
  pendingParse,
  offlineQueue,
  isOffline,
  workerProfile,
  micState = "idle",
  interimText = "",
  silenceRemainingMs = 3000,
  highlightSnapshot = false,
  isAutoConfirmListening = false,
  focusRepairSignal = 0,
  onOpenProfileModal,
  onQuickLogDay,
  onConfirm,
  onDismissPending,
  onCancelAutoConfirm,
  onSelectQueryCandidate,
  onOpenDueClient,
  onSpeak,
  onSyncOfflineQueue,
  onRetrySpeak,
  onStopListening,
  onCancelListening,
  onRunPromptText,
  onDeleteEntry,
  onNavigateTab,
}) => {
  const t = TRANSLATIONS[language];
  const [viewMode, setViewMode] = useState<"assistant" | "worklog">("assistant");
  const [selectedFilterCardId, setSelectedFilterCardId] = useState<number | null>(null);
  const [selectedLedgerEntry, setSelectedLedgerEntry] = useState<LedgerEntry | null>(null);
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(false);
  const [deletingEntry, setDeletingEntry] = useState(false);
  const [draftItems, setDraftItems] = useState<LedgerItemDraft[]>([]);
  const [draftCard, setDraftCard] = useState<WorkCardCreate | null>(null);
  const [editingDraft, setEditingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const repairContainerRef = useRef<HTMLDivElement | null>(null);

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
    const msg =
      language === "hi"
        ? `कुल बकाया ${Math.round(totals.pending)} रुपये लेना है। इसमें ${Math.round(
            totals.earned
          )} रुपये कमाई, ${Math.round(totals.parts)} रुपये सामान, और ${Math.round(
            totals.advances
          )} रुपये खर्ची शामिल है।`
        : language === "en"
        ? `Your total pending balance is ${Math.round(totals.pending)} rupees, with ${Math.round(
            totals.earned
          )} rupees earned, ${Math.round(totals.parts)} rupees in parts, minus ${Math.round(
            totals.advances
          )} rupees advance.`
        : `Kul ${Math.round(totals.pending)} rupaye baaki lena hai. ${Math.round(
            totals.earned
          )} rupaye kamaai, ${Math.round(totals.parts)} rupaye samaan, aur ${Math.round(
            totals.advances
          )} rupaye kharchi.`;
    onSpeak(msg);
  };

  const handleSelectCandidate = (candidateCardId: number) => {
    onCancelAutoConfirm?.();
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
      `${candidate.client_name}. Net ${formatINR(candidate.net_balance_preview)}. ${t.pleaseConfirmTitle}?`
    );
  };

  const handleSingleSlotAmountChange = (idx: number, val: string) => {
    const num = parseFloat(val);
    setDraftItems((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              amount: Number.isNaN(num) ? 0 : num,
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

  const latestEntry = ledgerEntries[0] || null;
  const quickPromptChips = useMemo(() => {
    const hints = t.voiceHintsLog || [];
    return hints.slice(0, 3);
  }, [t.voiceHintsLog]);

  const pendingClientsCount = useMemo(() => {
    if (!dues) return 0;
    return dues.clients.filter((c) => c.net_pending > 0).length;
  }, [dues]);

  return (
    <div className="space-y-3.5">
      {/* 1. Always-Visible Glanceable 2-Column Split Snapshot Card */}
      <section
        className={`rounded-[16px] bg-white border p-4 transition-all duration-300 ${
          highlightSnapshot
            ? "border-[#16A34A] bg-[#F0FDF4]/60 shadow-[0_0_0_4px_rgba(22,163,74,0.16),0_6px_18px_rgba(15,23,42,0.06)]"
            : "border-[#E2E8F0] shadow-[0_4px_14px_rgba(15,23,42,0.05)]"
        }`}
      >
        <div className="grid grid-cols-[1fr_1px_1fr] items-center gap-3.5">
          <div className="min-w-0">
            <div className="text-[12px] font-medium text-[#64748B] truncate">
              {t.badgeEarned}
            </div>
            <div className="text-[20px] leading-tight font-extrabold tracking-tight tabular-nums whitespace-nowrap text-[#0F172A] mt-0.5">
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
            <div className="text-[20px] leading-tight font-extrabold tracking-tight tabular-nums whitespace-nowrap text-[#D97706] mt-0.5">
              {pendingClientsCount > 0
                ? `${pendingClientsCount} (${formatINR(totals.pending)})`
                : formatINR(totals.pending)}
            </div>
          </button>
        </div>

        {/* Hairline Math Strip + 1-Tap Speak Balance Pill */}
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

      {/* Compact 2-Pill View Switcher (shown when Idle and not confirming/disambiguating) */}
      {micState === "idle" && !showConfirmationGate && !isDisambiguating && (
        <div className="bg-[#F1F5F9] p-1 rounded-[12px] grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setViewMode("assistant")}
            className={`h-8 rounded-[10px] text-xs font-bold transition-all ${
              viewMode === "assistant"
                ? "bg-white text-[#0F172A] shadow-sm"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            {t.assistantViewTab}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("worklog")}
            className={`h-8 rounded-[10px] text-xs font-bold transition-all ${
              viewMode === "worklog"
                ? "bg-white text-[#0F172A] shadow-sm"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            {t.workLogViewTab} ({ledgerEntries.length})
          </button>
        </div>
      )}

      {/* VIEW 2 — LISTENING STAGE (Electric Teal Takeover while Mic is Listening) */}
      {micState === "listening" && (
        <section className="rounded-[16px] bg-white border border-[#99F6E4] shadow-[0_12px_28px_-4px_rgba(13,148,136,0.14)] p-5 text-center space-y-5 animate-slideUp">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F0FDFA] text-[#0D9488] border border-[#99F6E4] text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-[#0D9488] animate-blinkDot" />
              <span>{t.listeningStageTitle}</span>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#F1F5F9] text-[11px] font-bold text-[#0F766E] tabular-nums">
              {(silenceRemainingMs / 1000).toFixed(1)}s
            </span>
          </div>

          <div className="min-h-[96px] flex items-center justify-center px-2">
            <p className="text-[24px] sm:text-[26px] leading-snug font-semibold text-[#0F172A] tracking-tight break-words">
              {interimText ? `“${interimText}”` : t.micListening}
              <span className="inline-block w-[2.5px] h-[24px] bg-[#0D9488] align-text-bottom ml-1 rounded-full animate-cursorBlink" />
            </p>
          </div>

          {/* 9-bar Staggered Electric Teal Waveform */}
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-1.5 h-11" aria-hidden="true">
              {WAVE_DELAYS.map((delay, i) => (
                <span
                  key={i}
                  className="w-[3.5px] rounded-full bg-[#0D9488] animate-soundWave"
                  style={{ animationDelay: `${delay}s`, height: "12px" }}
                />
              ))}
            </div>
            <div className="h-1 w-full rounded-full bg-[#CCFBF1] overflow-hidden">
              <div
                className="h-full bg-[#0D9488] transition-all duration-100"
                style={{ width: `${Math.max(0, Math.min(100, (silenceRemainingMs / 3000) * 100))}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            {onCancelListening && (
              <button
                type="button"
                onClick={onCancelListening}
                className="h-12 px-4 rounded-[14px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] text-xs font-bold transition-colors"
              >
                {t.cancel}
              </button>
            )}
            {onStopListening && (
              <button
                type="button"
                onClick={onStopListening}
                className="flex-1 h-12 px-4 rounded-[14px] bg-[#F0FDFA] hover:bg-[#CCFBF1] border border-[#99F6E4] text-[#0D9488] text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>{t.doneSpeakingBtn}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* 2. Offline Queue Banner */}
      {offlineQueue.length > 0 && (
        <div className="rounded-2xl bg-[#FEF3C7] border border-[#F59E0B]/50 p-3 shadow-sm space-y-2 animate-slideUp">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[#92400E]">
              <CloudOff className="w-4 h-4 text-[#B45309] shrink-0" />
              <span>
                {t.offlinePendingSync} ({offlineQueue.length})
              </span>
            </span>
            {!isOffline && (
              <button
                type="button"
                onClick={onSyncOfflineQueue}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-bold shadow-sm transition-colors"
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
                <span className="text-xs text-[#1C1917] font-medium truncate">
                  "{q.transcript}"
                </span>
                <span className="shrink-0 text-[10px] font-bold text-[#92400E]">{q.createdAt}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Noise Retry Banner */}
      {pendingParse?.status === "noise_retry" && (
        <div className="rounded-2xl bg-[#FEF3C7] border-2 border-[#F59E0B] p-3.5 shadow-md animate-slideUp">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/80 flex items-center justify-center shrink-0">
              <MicOff className="w-4.5 h-4.5 text-[#B45309]" />
            </div>
            <div className="flex-1">
              <p className="font-bold text-xs text-[#78350F] leading-relaxed">
                {pendingParse.readback_text}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRetrySpeak}
                  className="px-3.5 py-1.5 rounded-xl bg-[#D94E28] hover:bg-[#B83312] text-white text-xs font-bold shadow-sm"
                >
                  {t.tryAgainSpeak}
                </button>
                <button
                  type="button"
                  onClick={onDismissPending}
                  className="px-3 py-1.5 rounded-xl bg-white border border-[#EAE3D7] text-xs font-semibold text-[#44403C]"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Duplicate Client Disambiguation Gate */}
      {isDisambiguating && pendingParse && (
        <div className="rounded-2xl border-2 border-[#D99B26] bg-[#FFFBEB] p-3.5 shadow-lg space-y-2.5 animate-slideUp">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[11px] font-extrabold border border-[#F59E0B]/40">
                <Users className="w-3.5 h-3.5" />
                {t.disambiguateTitle}
              </span>
              <p className="text-xs font-bold text-[#1C1917] mt-1.5 leading-relaxed">
                {pendingParse.readback_text}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSpeak(pendingParse.readback_text)}
              className="w-8 h-8 rounded-full bg-white border border-[#F59E0B]/40 text-[#B45309] flex items-center justify-center shrink-0"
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
                  className="w-full min-h-[58px] text-left p-2.5 rounded-xl border border-[#EAE3D7] hover:border-[#D94E28] bg-white shadow-sm flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tradeMeta.iconBg} ${tradeMeta.iconText}`}
                    >
                      <TradeIcon iconKey={tradeMeta.iconKey} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#1C1917] truncate">
                        {cand.client_name}
                      </div>
                      <div className="text-[11px] text-[#78716C] tabular-nums">
                        {tradeMeta.label} • {formatINR(cand.daily_rate)}/{t.perDayUnit}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-extrabold text-[#0D7A52] tabular-nums">
                      +{formatINR(cand.net_balance_preview)}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#78716C]" />
                  </div>
                </button>
              );
            })}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onDismissPending}
              className="text-xs font-semibold text-[#78716C] hover:text-[#1C1917] px-2 py-0.5"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      )}

      {/* 4B. Voice Answer Card (Zero-Confirm Readout for Balance/Earnings Queries) */}
      {isQueryAnswer && pendingParse && (
        <section className="rounded-[16px] bg-white border-2 border-[#BFDBFE] shadow-[0_12px_28px_-4px_rgba(29,78,216,0.12)] p-4 space-y-3 animate-slideUp">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10.5px] font-bold uppercase tracking-wider">
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t.voiceAnswerTitle}</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Listen"
                onClick={() =>
                  onSpeak(pendingParse.speech_text || pendingParse.readback_text)
                }
                className="w-8 h-8 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center"
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={t.cancel}
                onClick={onDismissPending}
                className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {(pendingParse.raw_transcript || pendingParse.normalized_transcript) && (
            <div className="text-xs italic text-[#64748B]">
              “{pendingParse.raw_transcript || pendingParse.normalized_transcript}”
            </div>
          )}

          <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 flex items-center justify-between gap-3">
            <p className="text-sm font-bold text-[#0F172A] leading-snug">
              {pendingParse.summary_text || pendingParse.readback_text}
            </p>
            <span className="text-2xl font-extrabold text-[#1D4ED8] tabular-nums whitespace-nowrap shrink-0">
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
              className="w-full h-11 px-4 rounded-[12px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors"
            >
              <span>{t.openInDuesBtn}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </section>
      )}

      {/* 5. Trust & Clarity Confirmation Card (with Visual Self-Correction Diff & Heard-Clearly Badge) */}
      {showConfirmationGate && (
        <div
          ref={repairContainerRef}
          className="rounded-[16px] bg-white border border-[#E2E8F0] shadow-[0_12px_28px_-4px_rgba(15,23,42,0.08)] overflow-hidden animate-slideUp"
        >
          <div className="h-1 bg-gradient-to-r from-[#1D4ED8] via-[#0D9488] to-[#16A34A]" />

          <div className="p-4 space-y-3">
            {/* Header Row: Category Pill + Auto-Listen / Confidence Tag + Listen Aloud */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F0FDF4] text-[#16A34A] text-[10.5px] font-bold uppercase tracking-wider border border-[#BBF7D0]">
                  <Check className="w-3 h-3" />
                  {t.pleaseConfirmTitle}
                </span>
                {isAutoConfirmListening ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F0FDFA] text-[#0D9488] text-[10.5px] font-bold border border-[#0D9488]/40 animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
                    {t.autoListenBadge}
                  </span>
                ) : (pendingParse?.confidence ?? 0.9) >= 0.85 ? (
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
                  onCancelAutoConfirm?.();
                  if (pendingParse) onSpeak(pendingParse.speech_text || pendingParse.readback_text);
                }}
                className="w-8 h-8 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center shrink-0"
                aria-label="Listen"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            {/* Messy Speech -> Structured Ledger Quote Strip */}
            {(pendingParse?.raw_transcript || pendingParse?.normalized_transcript) && (
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-[11.5px] text-[#475569] leading-snug">
                <span className="font-bold text-[#64748B] mr-1">{t.heardQuoteLabel}:</span>
                <span className="italic text-[#0F172A]">
                  “{pendingParse.raw_transcript || pendingParse.normalized_transcript}”
                </span>
              </div>
            )}

            {pendingParse?.corrections && pendingParse.corrections.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {pendingParse.corrections.map((corr, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] text-[10.5px] font-bold tabular-nums whitespace-nowrap"
                  >
                    <span className="line-through opacity-65">
                      {formatINR(corr.original)}
                    </span>
                    <span>→</span>
                    <span>{formatINR(corr.corrected)}</span>
                    <span>• {t.correctionAppliedLabel}</span>
                  </span>
                ))}
              </div>
            )}

            {/* Trust & Clarity Hero Summary Block (32px Bold Tabular Amount + Spoken Readback) */}
            <div className="py-3 border-y border-[#E2E8F0] space-y-1">
              {draftItems.length > 0 && (
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#64748B]">
                    {t.netPendingDueLabel}
                  </span>
                  <span className="text-[30px] leading-none font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap shrink-0 tracking-tight">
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
                  <div className="rounded-xl bg-[#F7F4EE] border border-[#EAE3D7] p-3 space-y-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tradeMeta.iconBg} ${tradeMeta.iconText}`}
                      >
                        <TradeIcon iconKey={tradeMeta.iconKey} className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm text-[#1C1917] flex items-center gap-1.5 truncate">
                          <PlusCircle className="w-3.5 h-3.5 text-[#D94E28] shrink-0" />
                          <span className="truncate">{draftCard.client_name}</span>
                        </div>
                        <span className="text-[11px] font-semibold text-[#57534E]">
                          {tradeMeta.label}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div
                        className={`p-2 rounded-xl border ${
                          pendingParse?.uncertain_field === "amount"
                            ? "bg-[#FEF3C7] border-[#F59E0B] ring-2 ring-[#FDE68A]"
                            : "bg-white border-[#EAE3D7]"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-semibold text-[#78716C]">
                          <span>
                            {t.rateLabel} / {t.perDayUnit}
                          </span>
                          {pendingParse?.uncertain_field === "amount" && (
                            <span className="text-[#B45309] font-bold">{t.tapToFixLabel}</span>
                          )}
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
                            className="w-full font-extrabold text-sm text-[#1C1917] bg-transparent focus:outline-none mt-0.5 tabular-nums"
                          />
                        ) : (
                          <div className="font-extrabold text-[#1C1917] text-sm tabular-nums mt-0.5">
                            {formatINR(draftCard.daily_rate)} / {t.perDayUnit}
                          </div>
                        )}
                      </div>

                      <div className="p-2 rounded-xl bg-white border border-[#EAE3D7]">
                        <div className="text-[#78716C] text-[10px] font-semibold">
                          {t.payoutLabel}
                        </div>
                        <div className="font-bold text-[#1C1917] truncate mt-0.5">
                          {formatPayoutMeta(draftCard.payout_cycle, draftCard.leave_rule, language)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

            {draftItems.length > 0 && (
              <div className="space-y-1.5">
                {pendingParse?.uncertain_field === "client" && (
                  <div className="p-2.5 rounded-xl bg-[#FEF3C7] border-2 border-[#F59E0B]">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-extrabold text-[#92400E]">
                        {t.disambiguateTitle}
                      </label>
                      <span className="px-2 py-0.5 rounded-full bg-white text-[#B45309] text-[10px] font-bold">
                        {t.tapToFixLabel}
                      </span>
                    </div>
                    <select
                      value={draftItems[0]?.card_id || ""}
                      onChange={(e) => handleSingleSlotClientChange(e.target.value)}
                      className="w-full rounded-xl border border-[#F59E0B]/50 bg-white px-2.5 py-1.5 text-sm font-bold text-[#1C1917]"
                    >
                      <option value="">{t.selectWorkCardOption}</option>
                      {workCards.map((wc) => (
                        <option key={wc.id} value={wc.id}>
                          {wc.client_name} ({getTradeMeta(wc.trade, language).label} •{" "}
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

                  const rowCls = isEarning
                    ? "bg-[#E9F7F1] border-[#B7E4D1] text-[#0D7A52]"
                    : isAdvance
                    ? "bg-[#FDF0F2] border-[#F6C3CE] text-[#B91C3C]"
                    : "bg-[#EEF2FC] border-[#C7D5F7] text-[#2447A8]";

                  const sign = isAdvance ? "-" : "+";
                  const badgeLabel = isEarning
                    ? t.badgeEarned
                    : isAdvance
                    ? t.badgeAdvance
                    : t.badgeParts;

                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${rowCls}`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-white shadow-sm">
                            {isEarning ? (
                              <ArrowUpRight className="w-3 h-3" />
                            ) : isAdvance ? (
                              <ArrowDownLeft className="w-3 h-3" />
                            ) : (
                              <Wrench className="w-3 h-3" />
                            )}
                            {badgeLabel}
                          </span>
                          <span className="text-xs font-bold text-[#1C1917] truncate">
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
                            ? "bg-[#FEF3C7] border-2 border-[#F59E0B] ring-2 ring-[#FDE68A]"
                            : "bg-white/90 shadow-sm"
                        }`}
                      >
                        {isAmtUncertain && (
                          <div className="text-[9px] font-extrabold text-[#B45309] text-right">
                            {t.tapToFixLabel}
                          </div>
                        )}
                        {editingDraft || isAmtUncertain ? (
                          <div className="flex items-center gap-0.5 tabular-nums">
                            <span className="text-xs font-bold">{sign}₹</span>
                            <input
                              type="number"
                              value={item.amount}
                              onChange={(e) => handleSingleSlotAmountChange(idx, e.target.value)}
                              className="w-16 text-right font-extrabold text-sm bg-transparent focus:outline-none"
                            />
                          </div>
                        ) : (
                          <span className="text-sm font-extrabold tabular-nums">
                            {sign}
                            {formatINR(item.amount)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={
                  submitting ||
                  (draftItems.length > 0 && draftItems.some((it) => !it.card_id))
                }
                onClick={() => {
                  onCancelAutoConfirm?.();
                  handleConfirmClick();
                }}
                className="w-full h-[50px] px-4 rounded-[14px] bg-[#16A34A] hover:bg-[#15803D] disabled:bg-stone-300 text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-[0.98]"
              >
                <CheckCircle2 className="w-4.5 h-4.5" />
                <span>{t.confirmSaveBtn}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onCancelAutoConfirm?.();
                    onRetrySpeak();
                  }}
                  className="flex-1 h-11 px-3 rounded-[14px] bg-[#F7F4EE] hover:bg-[#EFEAE0] border border-[#EAE3D7] text-[#1C1917] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#0D9488]" />
                  <span className="truncate">{t.retryVoiceBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCancelAutoConfirm?.();
                    setEditingDraft((e) => !e);
                  }}
                  className="h-11 px-3 rounded-[14px] bg-white hover:bg-[#F7F4EE] border border-[#EAE3D7] text-[#44403C] font-bold text-xs flex items-center gap-1 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{t.edit}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCancelAutoConfirm?.();
                    onDismissPending();
                  }}
                  className="h-11 px-3 rounded-[14px] bg-[#FDF0F2] hover:bg-[#FADBE0] border border-[#F6C3CE] text-[#B91C3C] font-bold text-xs flex items-center gap-1 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t.cancel}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 1 — ASSISTANT IDLE VIEW (Calm Prototype Hierarchy) */}
      {micState === "idle" && !showConfirmationGate && !isDisambiguating && viewMode === "assistant" && (
        <section className="space-y-3 pt-1">
          {quickPromptChips.length > 0 && onRunPromptText && (
            <div className="space-y-2.5">
              <div className="space-y-0.5">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#1D4ED8]">
                  {t.handsFreeEyebrow}
                </div>
                <h2 className="text-[20px] font-bold text-[#0F172A] tracking-tight leading-snug">
                  {t.trySayingHeading}
                </h2>
              </div>

              <div className="space-y-2.5">
                {quickPromptChips.map((promptText, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onRunPromptText(promptText)}
                    className="w-full min-h-[54px] px-3.5 py-2.5 rounded-[16px] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#1D4ED8]/45 flex items-center justify-between gap-3 text-left shadow-[0_2px_6px_rgba(15,23,42,0.03)] transition-all active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-[10px] bg-[#F1F5F9] text-[#1D4ED8] flex items-center justify-center shrink-0">
                        {idx === 0 ? (
                          <Mic className="w-4 h-4" />
                        ) : idx === 1 ? (
                          <FileText className="w-4 h-4" />
                        ) : (
                          <IndianRupee className="w-4 h-4" />
                        )}
                      </span>
                      <span className="text-[13.5px] font-medium text-[#0F172A] leading-snug line-clamp-2">
                        “{promptText}”
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {latestEntry && (
            <button
              type="button"
              onClick={() => {
                setSelectedFilterCardId(latestEntry.card_id);
                setViewMode("worklog");
              }}
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-[#F1F5F9] hover:bg-[#E2E8F0]/70 border border-[#E2E8F0]/70 flex items-center justify-between gap-2 text-xs transition-colors"
            >
              <span className="text-[#475569] truncate text-left">
                <span className="font-medium">{t.lastSavedLabel}: </span>
                <span className="font-semibold text-[#0F172A]">
                  {latestEntry.client_name} • {localizeLedgerNote(latestEntry.note, language)}
                </span>
              </span>
              <span className="font-bold text-[#0F172A] tabular-nums whitespace-nowrap shrink-0">
                {latestEntry.entry_type === "advance" || latestEntry.entry_type === "payment"
                  ? "-"
                  : "+"}
                {formatINR(latestEntry.amount)}
              </span>
            </button>
          )}
        </section>
      )}

      {/* VIEW 1B — WORK & LOG VIEW (Work Cards + Chronological Ledger Feed) */}
      {micState === "idle" && !showConfirmationGate && !isDisambiguating && viewMode === "worklog" && (
        <div className="space-y-3.5 animate-slideUp">
          {/* Active Work Cards Strip */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>{t.workCardsHeading}</span>
              </h2>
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

            <div className="flex overflow-x-auto gap-2.5 pb-1 snap-x no-scrollbar">
              {workCards.map((card) => {
                const active = selectedFilterCardId === card.id;
                const tradeMeta = getTradeMeta(card.trade, language);
                const pendingAmt = duesByCardId.get(card.id) ?? 0;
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
                    className={`min-w-[214px] max-w-[228px] h-[86px] shrink-0 snap-start rounded-[16px] px-3 py-2 border transition-all cursor-pointer flex flex-col justify-between shadow-[0_4px_14px_rgba(15,23,42,0.04)] ${
                      active
                        ? "bg-[#EFF6FF] border-[#1D4ED8] ring-2 ring-[#1D4ED8]/20"
                        : "bg-white border-[#E2E8F0] hover:border-[#1D4ED8]/50"
                    }`}
                  >
                    {/* Row 1: Medallion + Client Name + Pending Pill */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${tradeMeta.iconBg} ${tradeMeta.iconText}`}
                        >
                          <TradeIcon iconKey={tradeMeta.iconKey} className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-bold text-[13px] text-[#0F172A] truncate">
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

                    {/* Row 2: Rate & Trade + +1 Day Quick-Log + WhatsApp Share */}
                    <div className="flex items-center justify-between gap-1">
                      <div className="min-w-0 text-[10.5px] truncate">
                        <span className="font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                          {formatINR(card.daily_rate)}/{t.perDayUnit}
                        </span>
                        <span className="text-[#64748B]"> • {payoutText.split(" • ")[0]}</span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label="Listen"
                          onClick={(e) => {
                            e.stopPropagation();
                            const cardMsg =
                              language === "hi"
                                ? `${card.client_name}, ${Math.round(card.daily_rate)} रुपये प्रति दिन। बाकी ${Math.round(pendingAmt)} रुपये।`
                                : language === "en"
                                ? `${card.client_name}, ${Math.round(card.daily_rate)} rupees per day. ${Math.round(pendingAmt)} rupees pending.`
                                : `${card.client_name}, ${Math.round(card.daily_rate)} रुपये रोज़। कुल बाकी ${Math.round(pendingAmt)} रुपये।`;
                            onSpeak(cardMsg);
                          }}
                          className="w-6 h-6 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center shrink-0 transition-colors"
                        >
                          <Volume2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onQuickLogDay(card);
                          }}
                          className="px-2 py-0.5 rounded-full bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#BBF7D0] text-[#16A34A] text-[10px] font-bold transition-colors"
                        >
                          {t.quickDayBtn}
                        </button>
                        <button
                          type="button"
                          aria-label={`Share ${card.client_name} on WhatsApp`}
                          onClick={(e) => handleShareCardSummary(e, card)}
                          className="w-6 h-6 rounded-full bg-[#F1F5F9] hover:bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0 transition-colors"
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

      {/* 7. Unified Ledger Sheet (Khatabook/GPay-style grouped hairline list) */}
      <section>
        <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[#57534E] mb-1.5">
          {t.recentLogsHeading}
        </h2>

        <div className="space-y-3">
          {groupedEntries.map((group) => (
            <div key={group.dateGroup} className="space-y-1">
              <div className="text-[10px] font-extrabold text-[#78716C] uppercase tracking-wider px-1">
                {group.dateGroup}
              </div>

              <div className="bg-white rounded-2xl border border-[#EAE3D7] shadow-[0_2px_8px_rgba(28,25,23,0.04)] divide-y divide-[#EAE3D7] overflow-hidden">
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

                  const microHint = isEarning
                    ? t.amountHintEarned
                    : isAdvance
                    ? t.amountHintAdvance
                    : isParts
                    ? t.amountHintParts
                    : t.amountHintPaid;

                  const dayBadge = isEarning ? formatDayBadge(entry.days, language) : null;

                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        setSelectedLedgerEntry(entry);
                        setConfirmDeleteStep(false);
                      }}
                      className="w-full text-left flex items-stretch hover:bg-[#F8FAFC] transition-colors"
                    >
                      <div className={`w-1 shrink-0 ${leftStrip}`} />

                      <div className="px-3 py-2.5 flex-1 flex items-center justify-between gap-2.5 min-w-0">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${pillCls}`}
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
                            <span className="font-bold text-[13px] text-[#1C1917] truncate">
                              {entry.client_name}
                            </span>
                            {dayBadge && (
                              <span className="px-1.5 py-0.5 rounded-md bg-[#F7F4EE] border border-[#EAE3D7] text-[9.5px] font-bold text-[#57534E]">
                                {dayBadge}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 mt-1 min-w-0">
                            <span className="text-xs text-[#57534E] truncate leading-snug">
                              {localizeLedgerNote(entry.note, language)}
                            </span>
                            {timeLabel && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#A8A29E] shrink-0">
                                <Clock className="w-2.5 h-2.5" />
                                {timeLabel}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right leading-tight">
                            <div
                              className={`text-[15px] font-extrabold tabular-nums whitespace-nowrap ${amountCls}`}
                            >
                              {sign}
                              {formatINR(entry.amount)}
                            </div>
                            <div className="text-[10px] font-semibold text-[#64748B] mt-0.5">
                              {microHint}
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label="Listen"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSpeak(
                                `${entry.client_name}: ${Math.round(entry.amount)} ${
                                  language === "en" ? "rupees" : "रुपये"
                                }, ${localizeLedgerNote(entry.note, language)}`
                              );
                            }}
                            className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0 transition-colors"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </button>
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
        </div>
      )}

      {/* Minimal Ledger Entry Action Sheet (Listen Aloud + Safe Confirm Delete) */}
      {selectedLedgerEntry && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-[2px] flex items-end justify-center p-3 no-print">
          <div className="w-full max-w-[384px] bg-white rounded-[24px] border border-[#E2E8F0] shadow-2xl p-4 space-y-3 animate-slideUp">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#64748B] truncate">
                  {selectedLedgerEntry.client_name}
                </div>
                <div className="text-lg font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap mt-0.5">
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
                    `${selectedLedgerEntry.client_name}: ${formatINR(selectedLedgerEntry.amount)}, ${localizeLedgerNote(
                      selectedLedgerEntry.note,
                      language
                    )}`
                  );
                }}
                className="flex-1 h-11 px-3 rounded-[12px] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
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
                  className={`flex-1 h-11 px-3 rounded-[12px] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors ${
                    confirmDeleteStep
                      ? "bg-[#DC2626] hover:bg-[#B91C1C] text-white"
                      : "bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626]"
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
