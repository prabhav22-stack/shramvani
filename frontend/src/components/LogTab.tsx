import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  CloudOff,
  Edit3,
  MicOff,
  PlusCircle,
  RefreshCw,
  RotateCcw,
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
  isProcessing?: boolean;
  interimText?: string;
  silenceRemainingMs?: number;
  highlightSnapshot?: boolean;
  isAutoConfirmListening?: boolean;
  focusRepairSignal?: number;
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
  onDeleteEntry?: (entryId: number) => Promise<void>;
  onNavigateTab: (tab: TabId) => void;
}

const WAVE_DELAYS = [0, 0.15, 0.3, 0.08, 0.4, 0.22, 0.1, 0.35, 0.18];
const REPAIR_CHIPS = [-100, 100, 500];

function isSameLocalToday(dateStr: string): boolean {
  if (!dateStr) return false;
  const iso = dateStr.includes("T") ? dateStr : `${dateStr.replace(" ", "T")}Z`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return false;
  const now = new Date();
  return (
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate()
  );
}

export const LogTab: React.FC<LogTabProps> = ({
  language,
  workCards,
  ledgerEntries,
  dues,
  pendingParse,
  offlineQueue,
  isOffline,
  micState = "idle",
  isProcessing = false,
  interimText = "",
  silenceRemainingMs = 3000,
  highlightSnapshot = false,
  isAutoConfirmListening = false,
  focusRepairSignal = 0,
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
  onDeleteEntry,
  onNavigateTab,
}) => {
  const t = TRANSLATIONS[language];
  const [allEntriesSheetOpen, setAllEntriesSheetOpen] = useState(false);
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

  const snapshot = useMemo(() => {
    const todayEarned = ledgerEntries
      .filter((e) => e.entry_type === "earning" && isSameLocalToday(e.created_at))
      .reduce((acc, e) => acc + e.amount, 0);
    const totalPending = dues
      ? dues.clients.reduce((acc, c) => acc + Math.max(0, c.net_pending), 0)
      : 0;
    return { todayEarned, totalPending };
  }, [dues, ledgerEntries]);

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
              amount: Number.isNaN(num) ? 0 : Math.max(0, num),
              uncertain: false,
            }
          : item
      )
    );
  };

  const handleChipAdjustAmount = (idx: number, delta: number) => {
    onCancelAutoConfirm?.();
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

  const handleConfirmClick = async () => {
    setSubmitting(true);
    try {
      await onConfirm(draftItems, draftCard);
    } finally {
      setSubmitting(false);
    }
  };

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

  const recentEntries = useMemo(() => ledgerEntries.slice(0, 4), [ledgerEntries]);

  const sheetFilteredEntries = useMemo(
    () =>
      selectedFilterCardId
        ? ledgerEntries.filter((e) => e.card_id === selectedFilterCardId)
        : ledgerEntries,
    [ledgerEntries, selectedFilterCardId]
  );

  const renderLedgerRow = (entry: LedgerEntry) => {
    const isEarning = entry.entry_type === "earning";
    const isAdvance = entry.entry_type === "advance";
    const isParts = entry.entry_type === "parts";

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

    const { dateGroup, timeLabel } = formatRelativeDateTime(entry.created_at, language);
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
        className="w-full text-left rounded-[16px] bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors"
      >
        {/* Left: Client Name (16px semibold) + 1 crisp icon+label badge + muted date/note (13px) */}
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[16px] font-semibold text-[#0F172A] truncate">
              {entry.client_name}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${pillCls}`}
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
              <span>{badgeLabel}</span>
            </span>
            {dayBadge && (
              <span className="text-[11px] font-semibold text-[#475569]">{dayBadge}</span>
            )}
          </div>

          <div className="text-[13px] text-[#64748B] truncate">
            {dateGroup}
            {timeLabel ? ` · ${timeLabel}` : ""} · {localizeLedgerNote(entry.note, language)}
          </div>
        </div>

        {/* Right: Large bold ₹ amount (22-26px) + subtle tap-to-hear speaker icon */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`text-[22px] sm:text-[24px] leading-none font-bold tabular-nums whitespace-nowrap ${amountCls}`}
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
                `${entry.client_name}, ₹${Math.round(entry.amount)}, ${localizeLedgerNote(
                  entry.note,
                  language
                )}`
              );
            }}
            className="w-8 h-8 rounded-full bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#1D4ED8] flex items-center justify-center shrink-0 transition-colors"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* 1. Airy 2-Number Snapshot Strip: Today's Earned (Green) | Total Pending (Amber) */}
      <section
        className={`rounded-[16px] bg-white border p-4 transition-colors ${
          highlightSnapshot ? "border-[#16A34A] bg-[#F0FDF4]/50" : "border-[#E2E8F0]"
        }`}
      >
        <div className="grid grid-cols-[1fr_1px_1fr] items-center gap-4">
          <div className="min-w-0">
            <div className="text-[13px] text-[#64748B] truncate">{t.todayEarnedLabel}</div>
            <div className="text-[24px] leading-tight font-bold text-[#16A34A] tabular-nums whitespace-nowrap mt-0.5">
              {formatINR(snapshot.todayEarned)}
            </div>
          </div>

          <div className="w-px h-10 bg-[#E2E8F0]" />

          <button
            type="button"
            onClick={() => onNavigateTab("dues")}
            className="min-w-0 text-left group"
          >
            <div className="text-[13px] text-[#64748B] group-hover:text-[#1D4ED8] flex items-center justify-between gap-1">
              <span className="truncate">{t.totalPendingLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#1D4ED8] shrink-0" />
            </div>
            <div
              className={`text-[24px] leading-tight font-bold tabular-nums whitespace-nowrap mt-0.5 ${
                snapshot.totalPending > 0 ? "text-[#D97706]" : "text-[#0F172A]"
              }`}
            >
              {formatINR(snapshot.totalPending)}
            </div>
          </button>
        </div>
      </section>

      {/* Reassuring Localized Status Card during Parsing (replaces bare spinners) */}
      {isProcessing && (
        <section className="rounded-[16px] bg-[#EFF6FF] border border-[#BFDBFE] p-4 flex items-center gap-3 animate-slideUp">
          <span className="w-3 h-3 rounded-full bg-[#1D4ED8] animate-ping shrink-0" />
          <p className="text-[15px] font-semibold text-[#1E40AF]">{t.statusCalculatingCopy}</p>
        </section>
      )}

      {/* Active Voice Listening Stage */}
      {micState === "listening" && (
        <section className="rounded-[16px] bg-white border border-[#99F6E4] p-5 text-center space-y-5 animate-slideUp">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F0FDFA] text-[#0D9488] border border-[#99F6E4] text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-[#0D9488] animate-blinkDot" />
              <span>{t.listeningStageTitle}</span>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#F1F5F9] text-[11px] font-bold text-[#0F766E] tabular-nums">
              {(silenceRemainingMs / 1000).toFixed(1)}s
            </span>
          </div>

          <div className="min-h-[88px] flex items-center justify-center px-2">
            <p className="text-[22px] leading-snug font-semibold text-[#0F172A] break-words">
              {interimText ? `“${interimText}”` : t.micListening}
              <span className="inline-block w-[2.5px] h-[22px] bg-[#0D9488] align-text-bottom ml-1 rounded-full animate-cursorBlink" />
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-center gap-1.5 h-10" aria-hidden="true">
              {WAVE_DELAYS.map((delay, i) => (
                <span
                  key={i}
                  className="w-[3.5px] rounded-full bg-[#0D9488] animate-soundWave"
                  style={{ animationDelay: `${delay}s`, height: "12px" }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            {onCancelListening && (
              <button
                type="button"
                onClick={onCancelListening}
                className="h-11 px-4 rounded-[14px] bg-[#FEF2F2] text-[#DC2626] text-xs font-bold"
              >
                {t.cancel}
              </button>
            )}
            {onStopListening && (
              <button
                type="button"
                onClick={onStopListening}
                className="flex-1 h-11 px-4 rounded-[14px] bg-[#F0FDFA] border border-[#99F6E4] text-[#0D9488] text-sm font-bold inline-flex items-center justify-center gap-1.5"
              >
                <span>{t.doneSpeakingBtn}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* Offline Queue Banner */}
      {offlineQueue.length > 0 && (
        <div className="rounded-[16px] bg-[#FFFBEB] border border-[#FDE68A] p-3.5 space-y-2 animate-slideUp">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-[#D97706]">
              <CloudOff className="w-4 h-4 shrink-0" />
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
        </div>
      )}

      {/* Noise Retry Banner */}
      {pendingParse?.status === "noise_retry" && (
        <div className="rounded-[16px] bg-[#FFFBEB] border border-[#FDE68A] p-4 animate-slideUp">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-white border border-[#FDE68A] flex items-center justify-center shrink-0">
              <MicOff className="w-4 h-4 text-[#D97706]" />
            </div>
            <div className="flex-1 space-y-2.5">
              <p className="font-semibold text-[13.5px] text-[#0F172A] leading-relaxed">
                {pendingParse.readback_text}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRetrySpeak}
                  className="px-4 py-2 rounded-[12px] bg-[#1D4ED8] text-white text-xs font-bold"
                >
                  {t.tryAgainSpeak}
                </button>
                <button
                  type="button"
                  onClick={onDismissPending}
                  className="px-3 py-2 rounded-[12px] bg-white border border-[#E2E8F0] text-xs font-semibold text-[#64748B]"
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
        <div className="rounded-[16px] border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-3 animate-slideUp">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white text-[#D97706] text-[11px] font-bold border border-[#FDE68A]">
                <Users className="w-3.5 h-3.5" />
                {t.disambiguateTitle}
              </span>
              <p className="text-[13.5px] font-semibold text-[#0F172A] mt-2 leading-relaxed">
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
                  className="w-full min-h-[60px] text-left p-3 rounded-[14px] border border-[#E2E8F0] hover:border-[#1D4ED8] bg-white flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tradeMeta.iconBg} ${tradeMeta.iconText}`}
                    >
                      <TradeIcon iconKey={tradeMeta.iconKey} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-[16px] text-[#0F172A] truncate">
                        {cand.client_name}
                      </div>
                      <div className="text-[13px] text-[#64748B] tabular-nums">
                        {tradeMeta.label} · {formatINR(cand.daily_rate)}/{t.perDayUnit}
                      </div>
                    </div>
                  </div>
                  <span className="text-[20px] font-bold text-[#16A34A] tabular-nums shrink-0">
                    {formatINR(cand.net_balance_preview)}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onDismissPending}
              className="text-xs font-semibold text-[#64748B] px-2 py-1"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      )}

      {/* Voice Query Answer Card */}
      {isQueryAnswer && pendingParse && (
        <section className="rounded-[16px] bg-white border border-[#BFDBFE] p-4 space-y-3 animate-slideUp">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[11px] font-bold uppercase tracking-wider">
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

          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 flex items-center justify-between gap-3">
            <p className="text-[14px] font-semibold text-[#0F172A] leading-snug">
              {pendingParse.summary_text || pendingParse.readback_text}
            </p>
            <span className="text-[26px] font-bold text-[#1D4ED8] tabular-nums whitespace-nowrap shrink-0">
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
              className="w-full h-11 px-4 rounded-[14px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <span>{t.openInDuesBtn}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </section>
      )}

      {/* Mandatory Confirmation Gate with Thumb-Friendly -100 / +100 / +500 Repair Chips */}
      {showConfirmationGate && (
        <div
          ref={repairContainerRef}
          className={`rounded-[16px] bg-white border p-4 space-y-3 animate-slideUp ${
            pendingParse?.uncertain_field ? "border-[#D97706]" : "border-[#E2E8F0]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFBEB] text-[#D97706] text-[11px] font-bold uppercase tracking-wider border border-[#FDE68A]">
                <Check className="w-3 h-3" />
                {t.pleaseConfirmTitle}
              </span>
              {isAutoConfirmListening && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F0FDFA] text-[#0D9488] text-[11px] font-bold border border-[#99F6E4] animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
                  {t.autoListenBadge}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                onCancelAutoConfirm?.();
                if (pendingParse) onSpeak(pendingParse.speech_text || pendingParse.readback_text);
              }}
              className="w-8 h-8 rounded-full bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0"
              aria-label="Listen"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>

          {pendingParse?.corrections && pendingParse.corrections.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {pendingParse.corrections.map((corr, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] text-[11px] font-bold tabular-nums"
                >
                  <span className="line-through opacity-65">{formatINR(corr.original)}</span>
                  <span>→</span>
                  <span>{formatINR(corr.corrected)}</span>
                  <span>· {t.correctionAppliedLabel}</span>
                </span>
              ))}
            </div>
          )}

          {draftItems.length > 0 && (
            <div className="py-2 border-y border-[#E2E8F0] flex items-baseline justify-between gap-2">
              <span className="text-[13px] font-medium text-[#64748B]">
                {t.netPendingDueLabel}
              </span>
              <span className="text-[28px] leading-none font-bold text-[#0F172A] tabular-nums">
                {formatINR(computeDraftNet(draftItems))}
              </span>
            </div>
          )}

          {draftCard && (
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <PlusCircle className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  <span className="text-[16px] font-semibold text-[#0F172A] truncate">
                    {draftCard.client_name}
                  </span>
                </div>
                <span className="text-[20px] font-bold text-[#16A34A] tabular-nums">
                  {formatINR(draftCard.daily_rate)}/{t.perDayUnit}
                </span>
              </div>
              <div className="text-[13px] text-[#64748B]">
                {getTradeMeta(draftCard.trade, language).label} ·{" "}
                {formatPayoutMeta(draftCard.payout_cycle, draftCard.leave_rule, language)}
              </div>
            </div>
          )}

          {draftItems.length > 0 && (
            <div className="space-y-2">
              {pendingParse?.uncertain_field === "client" && (
                <div className="p-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]">
                  <select
                    value={draftItems[0]?.card_id || ""}
                    onChange={(e) => handleSingleSlotClientChange(e.target.value)}
                    className="w-full rounded-xl border border-[#FDE68A] bg-white px-2.5 py-2 text-sm font-semibold text-[#0F172A]"
                  >
                    <option value="">{t.selectWorkCardOption}</option>
                    {workCards.map((wc) => (
                      <option key={wc.id} value={wc.id}>
                        {wc.client_name} ({formatINR(wc.daily_rate)}/{t.perDayUnit})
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
                const sign = isAdvance ? "-" : "+";
                const badgeLabel = isEarning
                  ? t.badgeEarned
                  : isAdvance
                  ? t.badgeAdvance
                  : t.badgeParts;

                return (
                  <div
                    key={idx}
                    className={`rounded-[14px] border p-3 space-y-2 ${
                      isAmtUncertain
                        ? "bg-[#FFFBEB] border-[#D97706]"
                        : "bg-[#F8FAFC] border-[#E2E8F0]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[16px] font-semibold text-[#0F172A] truncate">
                          {item.client_name || "—"}
                        </div>
                        <div className="text-[13px] text-[#64748B] truncate">
                          {badgeLabel} · {localizeLedgerNote(item.note, language)}
                        </div>
                      </div>

                      {editingDraft || isAmtUncertain ? (
                        <div className="flex items-center gap-0.5 bg-white border border-[#D97706] rounded-xl px-2.5 py-1 tabular-nums shrink-0">
                          <span className="text-sm font-bold text-[#D97706]">{sign}₹</span>
                          <input
                            type="number"
                            value={item.amount}
                            onChange={(e) => handleSingleSlotAmountChange(idx, e.target.value)}
                            className="w-20 text-right font-bold text-[20px] text-[#0F172A] bg-transparent focus:outline-none"
                          />
                        </div>
                      ) : (
                        <span
                          className={`text-[22px] font-bold tabular-nums whitespace-nowrap shrink-0 ${
                            isEarning
                              ? "text-[#16A34A]"
                              : isAdvance
                              ? "text-[#DC2626]"
                              : "text-[#D97706]"
                          }`}
                        >
                          {sign}
                          {formatINR(item.amount)}
                        </span>
                      )}
                    </div>

                    {/* Thumb-Friendly -₹100, +₹100, +₹500 Repair Chips */}
                    <div className="flex items-center gap-2 pt-0.5">
                      {REPAIR_CHIPS.map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          onClick={() => handleChipAdjustAmount(idx, delta)}
                          className="flex-1 h-8 rounded-full bg-white hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#1D4ED8] text-[12px] font-bold text-[#0F172A] tabular-nums transition-colors"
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
              disabled={
                submitting || (draftItems.length > 0 && draftItems.some((it) => !it.card_id))
              }
              onClick={() => {
                onCancelAutoConfirm?.();
                handleConfirmClick();
              }}
              className="w-full h-12 px-4 rounded-[14px] bg-[#16A34A] hover:bg-[#15803D] disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-1.5 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{t.confirmSaveBtn}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onCancelAutoConfirm?.();
                  onRetrySpeak();
                }}
                className="flex-1 h-10 px-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-semibold text-xs flex items-center justify-center gap-1.5"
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
                className="h-10 px-3 rounded-[12px] bg-white border border-[#E2E8F0] text-[#475569] font-bold text-xs flex items-center gap-1"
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
                className="h-10 px-3 rounded-[12px] bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] font-bold text-xs flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t.cancel}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Calm Idle Home Canvas: Latest 3-4 Entries + "See all entries" */}
      {micState === "idle" && !isProcessing && !showConfirmationGate && !isDisambiguating && (
        <section className="space-y-3 pt-1">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-[13px] font-bold uppercase tracking-wider text-[#64748B]">
              {t.recentLogsHeading}
            </h2>
            <span className="text-[12px] text-[#64748B]">{t.trySayingHeading}</span>
          </div>

          <div className="space-y-2.5">{recentEntries.map(renderLedgerRow)}</div>

          {ledgerEntries.length === 0 && (
            <div className="text-center py-8 text-[13px] text-[#64748B] bg-white rounded-[16px] border border-[#E2E8F0]">
              {t.noEntriesMsg}
            </div>
          )}

          {ledgerEntries.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedFilterCardId(null);
                setAllEntriesSheetOpen(true);
              }}
              className="w-full h-11 rounded-[14px] bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[13px] font-semibold text-[#1D4ED8] flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>
                {t.seeAllEntriesBtn} ({ledgerEntries.length})
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </section>
      )}

      {/* "See all entries" Bottom Sheet */}
      {allEntriesSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex items-end justify-center no-print"
          onClick={() => setAllEntriesSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[408px] max-h-[85dvh] bg-[#F8FAFC] rounded-t-[24px] border-t border-x border-[#E2E8F0] flex flex-col animate-slideUp overflow-hidden"
          >
            <div className="bg-white px-4 pt-2.5 pb-3 border-b border-[#E2E8F0] shrink-0 space-y-2.5">
              <div className="w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto" />
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[16px] text-[#0F172A]">
                  {t.recentLogsHeading} ({ledgerEntries.length})
                </span>
                <button
                  type="button"
                  onClick={() => setAllEntriesSheetOpen(false)}
                  aria-label={t.cancel}
                  className="p-2 rounded-full bg-[#F1F5F9] text-[#475569]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex overflow-x-auto gap-1.5 pb-0.5 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedFilterCardId(null)}
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold border shrink-0 ${
                    selectedFilterCardId === null
                      ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                      : "bg-white text-[#64748B] border-[#E2E8F0]"
                  }`}
                >
                  {t.allFilterLabel}
                </button>
                {workCards.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setSelectedFilterCardId(card.id)}
                    className={`px-3 py-1 rounded-full text-[12px] font-semibold border shrink-0 ${
                      selectedFilterCardId === card.id
                        ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                        : "bg-white text-[#64748B] border-[#E2E8F0]"
                    }`}
                  >
                    {card.client_name}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 space-y-2.5 overflow-y-auto flex-1">
              {sheetFilteredEntries.map(renderLedgerRow)}
            </div>
          </div>
        </div>
      )}

      {/* Ledger Entry Detail / Safe Delete Bottom Sheet */}
      {selectedLedgerEntry && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex items-end justify-center p-3 no-print"
          onClick={() => {
            setSelectedLedgerEntry(null);
            setConfirmDeleteStep(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[392px] bg-white rounded-[24px] border border-[#E2E8F0] p-4 space-y-3 animate-slideUp"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[16px] font-semibold text-[#0F172A] truncate">
                  {selectedLedgerEntry.client_name}
                </div>
                <div className="text-[26px] font-bold text-[#0F172A] tabular-nums whitespace-nowrap mt-0.5">
                  {selectedLedgerEntry.entry_type === "advance" ||
                  selectedLedgerEntry.entry_type === "payment"
                    ? "-"
                    : "+"}
                  {formatINR(selectedLedgerEntry.amount)}
                </div>
                <p className="text-[13px] text-[#64748B] mt-0.5">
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
