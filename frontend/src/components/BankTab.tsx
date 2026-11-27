import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Search,
  ShieldAlert,
  Volume2,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { BankAlert, LanguageCode } from "../types";
import { formatINR, formatRelativeDateTime } from "../utils/format";

interface BankTabProps {
  language: LanguageCode;
  alerts: BankAlert[];
  onAnalyzeSms: (smsText: string, question?: string) => Promise<BankAlert>;
  onMarkPaidFromMatch: (cardId: number, amount: number, clientName: string) => Promise<void>;
  onSpeak: (text: string) => void;
}

const SAMPLE_CHIPS = [
  {
    id: "mab",
    icon: "⚠️",
    label: "MAB Penalty SMS",
    sms: "SBI: A/c X4821 debited by Rs. 177.00 towards MAB Penalty / Min Bal Chrg on 26-Nov. Avl Bal Rs. 412.00.",
  },
  {
    id: "credit",
    icon: "💚",
    label: "Incoming UPI Credit",
    sms: "HDFC Bank: Rs. 630.00 credited to A/c XX9102 via UPI/CR from Ramesh Kumar on 26-Nov.",
  },
  {
    id: "scam",
    icon: "🚨",
    label: "Fake UPI Collect Scam",
    sms: "You have received a UPI Collect Request of Rs. 4,500 from KYC-Verify. Enter UPI PIN to receive cashback.",
  },
];

export const BankTab: React.FC<BankTabProps> = ({
  language,
  alerts,
  onAnalyzeSms,
  onMarkPaidFromMatch,
  onSpeak,
}) => {
  const t = TRANSLATIONS[language];
  const [smsText, setSmsText] = useState("");
  const [question, setQuestion] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [expandedSmsIds, setExpandedSmsIds] = useState<Record<number, boolean>>({});

  const handleAnalyze = async (textToUse?: string) => {
    const target = (textToUse ?? smsText).trim();
    if (!target) return;
    setAnalyzing(true);
    try {
      await onAnalyzeSms(target, question.trim() || undefined);
      if (!textToUse) {
        setSmsText("");
        setQuestion("");
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleOriginalSms = (id: number) => {
    setExpandedSmsIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const latestScam = alerts.find((a) => a.is_scam);
  const latestMatchedCredit = alerts.find(
    (a) =>
      a.category === "credit" &&
      a.matched_card_id !== null &&
      a.matched_pending_amount !== null &&
      a.matched_pending_amount > 0
  );

  return (
    <div className="space-y-4">
      {/* 1. Full-Width RED UPI COLLECT SCAM SHIELD */}
      {latestScam && (
        <div className="rounded-2xl bg-gradient-to-br from-red-600 to-rose-800 text-white p-5 shadow-xl ring-4 ring-red-200 space-y-3 animate-scamPulse">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-7 h-7 text-amber-200 animate-pulse" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-base tracking-wide leading-snug">
                🚨 {t.scamWarningTitle}
              </div>
              {latestScam.amount && (
                <div className="text-xs font-bold text-red-100 tabular-nums mt-0.5">
                  Trap Amount: {formatINR(latestScam.amount)}
                </div>
              )}
            </div>
          </div>

          {/* High-clarity visual rule box */}
          <div className="bg-black/25 rounded-xl p-3 flex items-center gap-2.5 border border-white/15">
            <span className="text-base shrink-0">❌</span>
            <span className="text-xs font-extrabold text-white leading-snug">
              {t.scamPinRule}
            </span>
          </div>

          <p className="text-sm font-semibold text-white/95 leading-relaxed">
            {latestScam.plain_summary}
          </p>

          <button
            type="button"
            onClick={() => onSpeak(latestScam.plain_summary)}
            className="w-full h-11 px-4 rounded-xl bg-white hover:bg-red-50 text-red-700 font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <Volume2 className="w-4 h-4" />
            <span>{t.replayWarning}</span>
          </button>
        </div>
      )}

      {/* 2. Auto-Matched Credit 1-Tap Action Card */}
      {latestMatchedCredit && latestMatchedCredit.matched_card_id && (
        <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border-2 border-emerald-400 p-4 shadow-md space-y-3 animate-slideUp">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{t.autoMatchedLabel}</span>
            </div>
            <span className="text-base font-extrabold text-emerald-800 tabular-nums">
              {formatINR(
                latestMatchedCredit.amount || latestMatchedCredit.matched_pending_amount || 0
              )}
            </span>
          </div>

          <div className="text-xs font-semibold text-emerald-900 leading-relaxed">
            {latestMatchedCredit.matched_client_name} — {latestMatchedCredit.plain_summary}
          </div>

          <button
            type="button"
            onClick={() =>
              onMarkPaidFromMatch(
                latestMatchedCredit.matched_card_id!,
                latestMatchedCredit.amount || latestMatchedCredit.matched_pending_amount || 0,
                latestMatchedCredit.matched_client_name || "Client"
              )
            }
            className="w-full h-12 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm flex items-center justify-center gap-2 transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {latestMatchedCredit.matched_client_name}:{" "}
              {formatINR(
                latestMatchedCredit.amount || latestMatchedCredit.matched_pending_amount || 0
              )}{" "}
              {t.markPaid}
            </span>
          </button>
        </div>
      )}

      {/* 3. SMS / UPI Alert Analyzer Card */}
      <div className="rounded-2xl bg-white border border-stone-200/90 p-4 shadow-[0_2px_10px_rgba(15,23,42,0.05)] space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-extrabold text-slate-900 leading-snug">
            {t.bankShieldHeading}
          </h2>
        </div>

        {/* 3 Quick Sample Chips */}
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => {
                setSmsText(chip.sms);
                handleAnalyze(chip.sms);
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors flex items-center gap-1 ${
                chip.id === "scam"
                  ? "bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100"
                  : chip.id === "credit"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                  : "bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100"
              }`}
            >
              <span>{chip.icon}</span>
              <span>{chip.label}</span>
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          value={smsText}
          onChange={(e) => setSmsText(e.target.value)}
          placeholder={t.pasteSmsPlaceholder}
          className="w-full min-h-[88px] rounded-xl border border-stone-200 bg-stone-50 focus:bg-white px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400"
        />

        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t.askQuestionPlaceholder}
          className="w-full rounded-xl border border-stone-200 bg-stone-50 focus:bg-white px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400"
        />

        <button
          type="button"
          disabled={analyzing || !smsText.trim()}
          onClick={() => handleAnalyze()}
          className="w-full h-12 px-4 rounded-xl bg-[#0F1D36] hover:bg-[#182C50] disabled:bg-stone-300 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          <Search className="w-4 h-4" />
          <span>{analyzing ? "..." : t.analyzeSmsBtn}</span>
        </button>
      </div>

      {/* 4. Plain-Language Alert History */}
      <div className="space-y-2.5">
        {alerts.map((alert) => {
          const isExpanded = Boolean(expandedSmsIds[alert.id]);
          const { dateGroup, timeLabel } = formatRelativeDateTime(alert.created_at, language);

          const cardCls = alert.is_scam
            ? "border-rose-300 bg-rose-50/70"
            : alert.category === "credit"
            ? "border-emerald-300 bg-emerald-50/50"
            : alert.category === "charge"
            ? "border-amber-300 bg-amber-50/50"
            : "border-blue-200 bg-blue-50/40";

          const iconEl = alert.is_scam ? (
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
          ) : alert.category === "credit" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : alert.category === "charge" ? (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-blue-600 shrink-0" />
          );

          return (
            <div
              key={alert.id}
              className={`rounded-2xl border p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)] space-y-2.5 ${cardCls}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {iconEl}
                  <span className="text-[11px] font-extrabold uppercase text-slate-700">
                    {alert.category}
                  </span>
                  {alert.amount !== null && (
                    <span className="text-base font-extrabold text-slate-900 tabular-nums">
                      {formatINR(alert.amount)}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSpeak(alert.plain_summary)}
                  aria-label={t.listenAloud}
                  className="w-10 h-10 rounded-full bg-white border border-stone-200 hover:bg-orange-50 text-orange-600 flex items-center justify-center shrink-0 shadow-sm transition-colors"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs font-semibold text-slate-900 leading-relaxed">
                {alert.plain_summary}
              </p>

              <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                <span>
                  {dateGroup}
                  {timeLabel ? ` • ${timeLabel}` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => toggleOriginalSms(alert.id)}
                  className="inline-flex items-center gap-1 font-bold text-slate-600 hover:text-slate-900"
                >
                  <span>{t.originalSmsLabel}</span>
                  {isExpanded ? (
                    <ChevronUp className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>
              </div>

              {isExpanded && (
                <div className="text-[11px] font-mono text-slate-600 bg-white rounded-xl px-3 py-2 border border-stone-200">
                  "{alert.raw_text}"
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
