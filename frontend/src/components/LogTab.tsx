import React, { useEffect, useMemo, useState } from "react";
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
  MicOff,
  PlusCircle,
  RefreshCw,
  Share2,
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
  OfflineQueuedTranscript,
  TabId,
  VoiceParseResponse,
  WorkCard,
  WorkCardCreate,
} from "../types";
import {
  formatINR,
  formatPayoutMeta,
  formatRelativeDateTime,
  getTradeMeta,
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
  onConfirm: (items: LedgerItemDraft[], workCard?: WorkCardCreate | null) => Promise<void>;
  onDismissPending: () => void;
  onSpeak: (text: string) => void;
  onSyncOfflineQueue: () => void;
  onRetrySpeak: () => void;
  onNavigateTab: (tab: TabId) => void;
}

export const LogTab: React.FC<LogTabProps> = ({
  language,
  workCards,
  ledgerEntries,
  dues,
  pendingParse,
  offlineQueue,
  isOffline,
  onConfirm,
  onDismissPending,
  onSpeak,
  onSyncOfflineQueue,
  onRetrySpeak,
  onNavigateTab,
}) => {
  const t = TRANSLATIONS[language];
  const [selectedFilterCardId, setSelectedFilterCardId] = useState<number | null>(null);
  const [draftItems, setDraftItems] = useState<LedgerItemDraft[]>([]);
  const [draftCard, setDraftCard] = useState<WorkCardCreate | null>(null);
  const [editingDraft, setEditingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!pendingParse) {
      setDraftItems([]);
      setDraftCard(null);
      setEditingDraft(false);
      return;
    }
    if (pendingParse.status === "needs_disambiguation") {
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

  const totalPendingAll = useMemo(() => {
    if (!dues) return 0;
    return dues.clients.reduce((sum, c) => sum + Math.max(0, c.net_pending), 0);
  }, [dues]);

  const totalEarnedAll = dues?.income_passbook.total_confirmed_earnings ?? 0;

  const handleSelectCandidate = (candidateCardId: number) => {
    if (!pendingParse) return;
    const candidate = pendingParse.candidates.find((c) => c.card_id === candidateCardId);
    if (!candidate) return;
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
    const text = `Namaste ${card.client_name}, ShramVani (${tradeMeta.label}): Daily Rate ${formatINR(
      card.daily_rate
    )}/${t.perDayUnit}. Current Pending: ${formatINR(pending)}.`;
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

  const isDisambiguating =
    pendingParse?.status === "needs_disambiguation" &&
    pendingParse.candidates.length > 0 &&
    draftItems.length === 0;

  const showConfirmationGate =
    pendingParse &&
    pendingParse.status !== "noise_retry" &&
    (draftCard !== null || draftItems.length > 0) &&
    !isDisambiguating;

  return (
    <div className="space-y-4">
      {/* 1. Hero "Aaj ka Hisaab" Summary Card */}
      <section className="rounded-2xl bg-gradient-to-br from-[#0F1D36] via-[#162C52] to-[#1E3A68] text-white p-4 shadow-md border border-white/10">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-300 leading-relaxed">
            {t.totalPendingLabel}
          </span>
          <button
            type="button"
            onClick={() => onNavigateTab("dues")}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/20 text-[11px] font-bold text-amber-300 transition-colors"
          >
            <span>{t.viewDuesLink}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="text-3xl font-extrabold tracking-tight tabular-nums text-emerald-300 mt-1">
          {formatINR(totalPendingAll)}
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-white tabular-nums">
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-300" />
            <span>
              +{formatINR(totalEarnedAll)} {t.amountHintEarned}
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-amber-200 tabular-nums">
            <Briefcase className="w-3.5 h-3.5 text-amber-300" />
            <span>
              {workCards.length} {t.activeJobsLabel}
            </span>
          </div>
        </div>
      </section>

      {/* 2. Offline Queue Banner */}
      {offlineQueue.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 shadow-sm space-y-2.5 animate-slideUp">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-900">
              <CloudOff className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {t.offlinePendingSync} ({offlineQueue.length})
              </span>
            </span>
            {!isOffline && (
              <button
                type="button"
                onClick={onSyncOfflineQueue}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-sm transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t.syncNowBtn}</span>
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            {offlineQueue.map((q) => (
              <div
                key={q.id}
                className="bg-white rounded-xl px-3 py-2 border border-amber-200 flex items-center justify-between gap-2"
              >
                <span className="text-xs text-slate-800 font-medium truncate">
                  "{q.transcript}"
                </span>
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                  {q.createdAt}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Noise Retry Banner */}
      {pendingParse?.status === "noise_retry" && (
        <div className="rounded-2xl bg-amber-50 border-2 border-amber-400 p-4 shadow-md animate-slideUp">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
              <MicOff className="w-5 h-5 text-amber-700" />
            </div>
            <div className="flex-1">
              <p className="font-bold text-sm text-amber-950 leading-relaxed">
                {pendingParse.readback_text}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRetrySpeak}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-sm"
                >
                  {t.tryAgainSpeak}
                </button>
                <button
                  type="button"
                  onClick={onDismissPending}
                  className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-xs font-semibold text-slate-700"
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
        <div className="rounded-2xl border-2 border-amber-400 bg-amber-50/80 p-4 shadow-lg space-y-3 animate-slideUp">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-200/80 text-amber-950 text-[11px] font-extrabold">
                <Users className="w-3.5 h-3.5" />
                {t.disambiguateTitle}
              </span>
              <p className="text-sm font-bold text-slate-900 mt-1.5 leading-relaxed">
                {pendingParse.readback_text}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSpeak(pendingParse.readback_text)}
              className="w-9 h-9 rounded-full bg-white border border-amber-300 hover:bg-amber-100 text-amber-800 flex items-center justify-center shrink-0"
              aria-label={t.listenAloud}
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            {pendingParse.candidates.map((cand) => {
              const isSelected = draftItems.some((i) => i.card_id === cand.card_id);
              const tradeMeta = getTradeMeta(cand.trade, language);
              return (
                <button
                  key={cand.card_id}
                  type="button"
                  onClick={() => handleSelectCandidate(cand.card_id)}
                  className={`w-full min-h-[64px] text-left p-3 rounded-2xl border-2 transition-all flex items-center justify-between gap-2 bg-white shadow-sm ${
                    isSelected
                      ? "border-emerald-500 ring-2 ring-emerald-200"
                      : "border-stone-200 hover:border-orange-400"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tradeMeta.iconBg} ${tradeMeta.iconText}`}
                    >
                      <TradeIcon iconKey={tradeMeta.iconKey} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">
                        {cand.client_name}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {tradeMeta.label} • {formatINR(cand.daily_rate)}/{t.perDayUnit}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="text-[10px] font-semibold text-slate-400">Net</div>
                      <div className="text-sm font-extrabold text-indigo-700 tabular-nums">
                        +{formatINR(cand.net_balance_preview)}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              );
            })}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onDismissPending}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-2 py-1"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      )}

      {/* 5. Mandatory Confirmation Gate */}
      {(showConfirmationGate ||
        (pendingParse?.status === "needs_disambiguation" && draftItems.length > 0)) && (
        <div className="rounded-2xl bg-white border-2 border-slate-900/10 shadow-xl overflow-hidden animate-slideUp">
          <div className="h-1.5 bg-gradient-to-r from-orange-500 via-amber-500 to-emerald-500" />

          <div className="p-4 space-y-3.5">
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                    <Check className="w-3 h-3" />
                    {t.pleaseConfirmTitle}
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-stone-100 text-slate-600 text-[10px] font-bold">
                    🎙️ {t.sayYesHint}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-600 mt-1.5 leading-relaxed">
                  {pendingParse?.readback_text}
                </p>
              </div>
              <button
                type="button"
                onClick={() => pendingParse && onSpeak(pendingParse.readback_text)}
                className="w-9 h-9 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0"
                aria-label={t.listenAloud}
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            {/* New Work Card Draft Preview */}
            {draftCard && (() => {
              const tradeMeta = getTradeMeta(draftCard.trade, language);
              return (
                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tradeMeta.iconBg} ${tradeMeta.iconText}`}
                      >
                        <TradeIcon iconKey={tradeMeta.iconKey} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-base text-slate-900 flex items-center gap-1.5 truncate">
                          <PlusCircle className="w-4 h-4 text-orange-500 shrink-0" />
                          <span className="truncate">{draftCard.client_name}</span>
                        </div>
                        <span className="text-xs font-semibold text-slate-600">
                          {tradeMeta.label}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div
                      className={`p-2.5 rounded-xl border ${
                        pendingParse?.uncertain_field === "amount"
                          ? "bg-amber-50 border-amber-400 ring-2 ring-amber-300"
                          : "bg-white border-stone-200"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
                        <span>Rate / {t.perDayUnit}</span>
                        {pendingParse?.uncertain_field === "amount" && (
                          <span className="text-amber-700 font-bold">{t.tapToFixLabel}</span>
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
                          className="w-full font-extrabold text-sm text-slate-900 bg-transparent focus:outline-none mt-0.5 tabular-nums"
                        />
                      ) : (
                        <div className="font-extrabold text-slate-900 text-sm tabular-nums mt-0.5">
                          {formatINR(draftCard.daily_rate)} / {t.perDayUnit}
                        </div>
                      )}
                    </div>

                    <div className="p-2.5 rounded-xl bg-white border border-stone-200">
                      <div className="text-slate-500 text-[10px] font-semibold">Payout</div>
                      <div className="font-bold text-slate-800 truncate mt-0.5">
                        {formatPayoutMeta(draftCard.payout_cycle, draftCard.leave_rule, language)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Daily Log Items Draft */}
            {draftItems.length > 0 && (
              <div className="space-y-2">
                {pendingParse?.uncertain_field === "client" && (
                  <div className="p-3 rounded-xl bg-amber-50 border-2 border-amber-400 ring-2 ring-amber-200">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-extrabold text-amber-900">
                        {t.disambiguateTitle}
                      </label>
                      <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-bold">
                        {t.tapToFixLabel}
                      </span>
                    </div>
                    <select
                      value={draftItems[0]?.card_id || ""}
                      onChange={(e) => handleSingleSlotClientChange(e.target.value)}
                      className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm font-bold text-slate-900"
                    >
                      <option value="">-- Select Work Card --</option>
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
                    ? "bg-[#ECFDF5] border-emerald-200 text-[#047857]"
                    : isAdvance
                    ? "bg-[#FFF1F2] border-rose-200 text-[#BE123C]"
                    : "bg-[#EFF6FF] border-blue-200 text-[#1D4ED8]";

                  const sign = isAdvance ? "-" : "+";
                  const badgeLabel = isEarning
                    ? t.badgeEarned
                    : isAdvance
                    ? t.badgeAdvance
                    : t.badgeParts;

                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${rowCls}`}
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
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {item.client_name || "Unassigned"}
                          </span>
                        </div>
                        <div className="text-xs opacity-90 truncate mt-1 font-medium">
                          {item.note}
                        </div>
                      </div>

                      <div
                        className={`shrink-0 rounded-xl px-2.5 py-1.5 ${
                          isAmtUncertain
                            ? "bg-amber-100 border-2 border-amber-500 ring-2 ring-amber-300"
                            : "bg-white/90 shadow-sm"
                        }`}
                      >
                        {isAmtUncertain && (
                          <div className="text-[9px] font-extrabold text-amber-800 text-right">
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
                          <span className="text-base font-extrabold tabular-nums">
                            {sign}
                            {formatINR(item.amount)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}

                <div className="rounded-xl bg-stone-100 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Net Hisaab</span>
                  <span className="text-base font-extrabold text-slate-900 tabular-nums">
                    {formatINR(computeDraftNet(draftItems))}
                  </span>
                </div>
              </div>
            )}

            {/* Action Footer */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={
                  submitting ||
                  (draftItems.length > 0 && draftItems.some((it) => !it.card_id))
                }
                onClick={handleConfirmClick}
                className="flex-1 min-h-[52px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-stone-300 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-colors"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>{t.confirmSaveBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => setEditingDraft((e) => !e)}
                className="min-h-[52px] px-3.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-slate-800 font-bold text-xs flex items-center gap-1"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{t.edit}</span>
              </button>

              <button
                type="button"
                onClick={onDismissPending}
                className="min-h-[52px] px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t.cancel}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Active Work Cards Carousel */}
      <section>
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5 text-orange-600" />
            <span>{t.workCardsHeading}</span>
          </h2>
          {selectedFilterCardId !== null && (
            <button
              type="button"
              onClick={() => setSelectedFilterCardId(null)}
              className="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700 text-[11px] font-bold"
            >
              {t.allFilterLabel}
            </button>
          )}
        </div>

        <div className="flex overflow-x-auto gap-3 pb-1.5 snap-x no-scrollbar">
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
                className={`min-w-[192px] max-w-[204px] shrink-0 snap-start text-left rounded-2xl p-3.5 border transition-all cursor-pointer shadow-[0_2px_10px_rgba(15,23,42,0.05)] ${
                  active
                    ? "bg-orange-50/60 border-orange-500 ring-2 ring-orange-200"
                    : "bg-white border-stone-200/90 hover:border-orange-300"
                }`}
              >
                {/* Top row: Distinct Trade Icon Badge + Pending or Active Check */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tradeMeta.iconBg} ${tradeMeta.iconText}`}
                  >
                    <TradeIcon iconKey={tradeMeta.iconKey} className="w-4.5 h-4.5" />
                  </div>
                  <div className="flex items-center gap-1">
                    {pendingAmt > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold tabular-nums">
                        {formatINR(pendingAmt)}
                      </span>
                    )}
                    {active && <CheckCircle2 className="w-4 h-4 text-orange-600 shrink-0" />}
                  </div>
                </div>

                {/* Client Name */}
                <div className="font-bold text-[15px] text-slate-900 truncate leading-snug">
                  {card.client_name}
                </div>

                {/* Rate Pill + Localized Trade */}
                <div className="flex items-center gap-1.5 mt-1.5">
                  <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-slate-900 text-xs font-extrabold tabular-nums">
                    {formatINR(card.daily_rate)}/{t.perDayUnit}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 truncate">
                    {tradeMeta.label}
                  </span>
                </div>

                {/* Bottom Footer: Clean Payout Cycle + 1-tap WhatsApp Share */}
                <div className="mt-2.5 pt-2 border-t border-stone-100 flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 truncate">
                    {payoutText}
                  </span>
                  <button
                    type="button"
                    aria-label={`Share ${card.client_name} on WhatsApp`}
                    onClick={(e) => handleShareCardSummary(e, card)}
                    className="w-7 h-7 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. Chronological Ledger Feed (Grouped by Relative Date) */}
      <section>
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2.5">
          {t.recentLogsHeading}
        </h2>

        <div className="space-y-4">
          {groupedEntries.map((group) => (
            <div key={group.dateGroup} className="space-y-2">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide px-1">
                {group.dateGroup}
              </div>

              {group.items.map(({ entry, timeLabel }) => {
                const isEarning = entry.entry_type === "earning";
                const isAdvance = entry.entry_type === "advance";
                const isParts = entry.entry_type === "parts";

                const leftStrip = isEarning
                  ? "bg-emerald-500"
                  : isAdvance
                  ? "bg-rose-500"
                  : isParts
                  ? "bg-blue-500"
                  : "bg-teal-600";

                const pillCls = isEarning
                  ? "bg-[#ECFDF5] text-[#047857]"
                  : isAdvance
                  ? "bg-[#FFF1F2] text-[#BE123C]"
                  : isParts
                  ? "bg-[#EFF6FF] text-[#1D4ED8]"
                  : "bg-teal-50 text-teal-800";

                const amountCls = isEarning
                  ? "text-[#047857]"
                  : isAdvance
                  ? "text-[#BE123C]"
                  : isParts
                  ? "text-[#1D4ED8]"
                  : "text-teal-700";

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

                return (
                  <div
                    key={entry.id}
                    className="bg-white rounded-2xl border border-stone-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.04)] overflow-hidden flex items-stretch"
                  >
                    <div className={`w-[5px] shrink-0 ${leftStrip}`} />

                    <div className="p-3.5 flex-1 flex items-center justify-between gap-3 min-w-0">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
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
                          <span className="font-bold text-sm text-slate-900 truncate">
                            {entry.client_name}
                          </span>
                        </div>

                        <div className="text-xs text-slate-600 mt-1 truncate leading-relaxed">
                          {entry.note}
                        </div>

                        {timeLabel && (
                          <div className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 mt-1">
                            <Clock className="w-3 h-3" />
                            <span>{timeLabel}</span>
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <div className={`text-lg font-extrabold tabular-nums ${amountCls}`}>
                          {sign}
                          {formatINR(entry.amount)}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-400">
                          {microHint}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}

          {filteredEntries.length === 0 && (
            <div className="text-center py-8 text-xs text-slate-500 bg-white rounded-2xl border border-dashed border-stone-300">
              No entries yet. Tap the mic below to log today's work!
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
