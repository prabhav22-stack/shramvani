import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Edit3,
  ImagePlus,
  Info,
  ShieldAlert,
  Volume2,
  X,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { BankAlert, LanguageCode } from "../types";
import { formatINR, formatRelativeDateTime } from "../utils/format";
import { blobToBase64, extractTextFromScreenshot, prewarmOcrWorker } from "../utils/ocr";

interface BankTabProps {
  language: LanguageCode;
  alerts: BankAlert[];
  apiKeySet?: boolean;
  onAnalyzeSms: (smsText: string, question?: string) => Promise<BankAlert>;
  onAnalyzeImage?: (payload: {
    image_base64: string;
    mime_type: string;
    extracted_text?: string;
    question?: string;
  }) => Promise<BankAlert>;
  onMarkPaidFromMatch: (cardId: number, amount: number, clientName: string) => Promise<void>;
  onSpeak: (text: string, opts?: { urgent?: boolean }) => void;
}

const SAMPLE_CHIPS = [
  {
    id: "mab",
    icon: "⚠️",
    label: "MAB Penalty",
    sms: "SBI: A/c X4821 debited by Rs. 177.00 towards MAB Penalty / Min Bal Chrg on 26-Nov. Avl Bal Rs. 412.00.",
  },
  {
    id: "credit",
    icon: "💚",
    label: "UPI Credit",
    sms: "HDFC Bank: Rs. 630.00 credited to A/c XX9102 via UPI/CR from Ramesh Kumar on 26-Nov.",
  },
  {
    id: "scam",
    icon: "🚨",
    label: "Fake Collect Scam",
    sms: "You have received a UPI Collect Request of Rs. 4,500 from KYC-Verify. Enter UPI PIN to receive cashback.",
  },
];

export const BankTab: React.FC<BankTabProps> = ({
  language,
  alerts,
  apiKeySet = false,
  onAnalyzeSms,
  onAnalyzeImage,
  onMarkPaidFromMatch,
  onSpeak,
}) => {
  const t = TRANSLATIONS[language];
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [checking, setChecking] = useState(false);
  const [checkProgress, setCheckProgress] = useState(0);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [showPasteSms, setShowPasteSms] = useState(false);
  const [pastedSmsText, setPastedSmsText] = useState("");
  const [rukoModalAlert, setRukoModalAlert] = useState<BankAlert | null>(null);
  const [expandedSmsIds, setExpandedSmsIds] = useState<Record<number, boolean>>({});
  const [editingCreditAmt, setEditingCreditAmt] = useState(false);
  const [creditAmtInput, setCreditAmtInput] = useState("");
  const [alertAmtOverrides, setAlertAmtOverrides] = useState<Record<number, number>>({});

  useEffect(() => {
    prewarmOcrWorker().catch(() => {});
  }, []);

  const handleAnalyzeText = async (textToUse: string) => {
    const target = textToUse.trim();
    if (!target) return;
    setAnalyzing(true);
    try {
      const alert = await onAnalyzeSms(target);
      if (alert.category === "not_bank") {
        setNoticeMsg(alert.plain_summary);
      } else {
        setNoticeMsg(null);
      }
      if (alert.is_scam) {
        setRukoModalAlert(alert);
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const processScreenshotFile = async (file: File | Blob) => {
    setNoticeMsg(null);
    setChecking(true);
    setCheckProgress(10);

    try {
      if (apiKeySet && onAnalyzeImage) {
        setCheckProgress(45);
        const imageBase64 = await blobToBase64(file);
        setCheckProgress(80);
        const alert = await onAnalyzeImage({
          image_base64: imageBase64,
          mime_type: file.type || "image/png",
        });
        setCheckProgress(100);
        if (alert.category === "not_bank") {
          setNoticeMsg(alert.plain_summary);
        }
        if (alert.is_scam) {
          setRukoModalAlert(alert);
        }
        return;
      }

      const extracted = await extractTextFromScreenshot(file, (pct) => setCheckProgress(pct));
      const cleanAlnum = extracted.text.replace(/[^A-Za-z0-9\u0900-\u097F]/g, "");
      if (!extracted.text || cleanAlnum.length < 12 || extracted.confidence < 35) {
        setNoticeMsg(t.ocrRetryMsg);
        onSpeak(t.ocrRetryMsg);
        return;
      }
      await handleAnalyzeText(extracted.text);
    } catch {
      setNoticeMsg(t.ocrRetryMsg);
      onSpeak(t.ocrRetryMsg);
    } finally {
      setChecking(false);
    }
  };

  const latestMatchedCredit = alerts.find(
    (a) =>
      a.category === "credit" &&
      a.matched_card_id !== null &&
      a.matched_pending_amount !== null &&
      a.matched_pending_amount > 0
  );

  return (
    <div className="space-y-4">
      {/* 1. Primary Two-Action Calm Scam & SMS Check Card */}
      <section className="rounded-[16px] bg-white border border-[#E2E8F0] p-4 space-y-3.5">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) processScreenshotFile(f);
            e.target.value = "";
          }}
        />

        <div className="text-center space-y-1">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">{t.bankShieldHeading}</h2>
          <p className="text-[13px] text-[#64748B]">{t.upiRuleSafe}</p>
        </div>

        {/* Centered Two Clear Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={checking || analyzing}
            onClick={() => fileInputRef.current?.click()}
            className="h-12 px-3 rounded-[14px] bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-300 text-white font-bold text-[13px] flex items-center justify-center gap-2 transition-colors"
          >
            <ImagePlus className="w-4 h-4 shrink-0" />
            <span className="truncate">{t.ocrUploadTitle}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPasteSms((v) => !v)}
            className={`h-12 px-3 rounded-[14px] font-bold text-[13px] border flex items-center justify-center gap-2 transition-colors ${
              showPasteSms
                ? "bg-[#0D9488] text-white border-[#0D9488]"
                : "bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#0F172A] border-[#E2E8F0]"
            }`}
          >
            <ClipboardPaste className="w-4 h-4 shrink-0 text-[#1D4ED8]" />
            <span className="truncate">{t.pasteSmsBtn}</span>
          </button>
        </div>

        {(checking || analyzing) && (
          <div className="space-y-1.5 pt-1">
            <div className="text-[12.5px] font-semibold text-[#1D4ED8] text-center">
              {t.ocrScanningText} {checking ? `${checkProgress}%` : ""}
            </div>
            {checking && (
              <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                <div
                  className="h-full bg-[#1D4ED8] transition-all duration-200"
                  style={{ width: `${checkProgress}%` }}
                />
              </div>
            )}
          </div>
        )}

        {noticeMsg && (
          <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3 text-[12.5px] font-semibold text-[#92400E] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <span className="leading-relaxed">{noticeMsg}</span>
          </div>
        )}

        {showPasteSms && (
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-2 animate-slideUp">
            <textarea
              rows={3}
              value={pastedSmsText}
              onChange={(e) => setPastedSmsText(e.target.value)}
              placeholder={t.pasteSmsPlaceholder}
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasteSms(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#64748B]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={analyzing || !pastedSmsText.trim()}
                onClick={async () => {
                  await handleAnalyzeText(pastedSmsText);
                  setPastedSmsText("");
                  setShowPasteSms(false);
                }}
                className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-300 text-white text-xs font-bold"
              >
                {t.analyzeSmsBtn}
              </button>
            </div>
          </div>
        )}

        {/* Subtle "Try Sample Alert" Row */}
        <div className="pt-2.5 border-t border-[#E2E8F0] space-y-2">
          <div className="text-[11px] font-semibold text-[#64748B]">{t.trySampleAlertLabel}</div>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                disabled={analyzing}
                onClick={() => handleAnalyzeText(chip.sms)}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold border transition-colors flex items-center gap-1 ${
                  chip.id === "scam"
                    ? "bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]"
                    : chip.id === "credit"
                    ? "bg-[#F0FDF4] border-[#BBF7D0] text-[#16A34A]"
                    : "bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]"
                }`}
              >
                <span>{chip.icon}</span>
                <span>{chip.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Auto-Matched Credit Action Card */}
      {latestMatchedCredit &&
        latestMatchedCredit.matched_card_id &&
        (() => {
          const defaultAmt =
            alertAmtOverrides[latestMatchedCredit.id] ??
            (latestMatchedCredit.amount || latestMatchedCredit.matched_pending_amount || 0);
          const effectiveAmt = editingCreditAmt
            ? Math.max(0, Number(creditAmtInput) || 0)
            : defaultAmt;

          return (
            <div className="rounded-[16px] bg-[#F0FDF4] border border-[#BBF7D0] p-4 space-y-2.5 animate-slideUp">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-semibold text-[#15803D] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4.5 h-4.5 text-[#16A34A] shrink-0" />
                  <span>{t.autoMatchedLabel}</span>
                </span>
                {editingCreditAmt ? (
                  <input
                    type="number"
                    autoFocus
                    value={creditAmtInput}
                    onChange={(e) => setCreditAmtInput(e.target.value)}
                    onBlur={() => {
                      const parsed = Number(creditAmtInput);
                      if (Number.isFinite(parsed) && parsed > 0) {
                        setAlertAmtOverrides((prev) => ({
                          ...prev,
                          [latestMatchedCredit.id]: parsed,
                        }));
                      }
                      setEditingCreditAmt(false);
                    }}
                    className="w-24 text-right font-bold text-[18px] text-[#0F172A] bg-white border border-[#16A34A] rounded-lg px-2 py-0.5 tabular-nums"
                  />
                ) : (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[24px] font-bold text-[#16A34A] tabular-nums whitespace-nowrap">
                      {formatINR(effectiveAmt)}
                    </span>
                    <button
                      type="button"
                      aria-label={t.editAmountBtn}
                      onClick={() => {
                        setCreditAmtInput(String(Math.round(defaultAmt)));
                        setEditingCreditAmt(true);
                      }}
                      className="p-1.5 rounded-full bg-white border border-[#BBF7D0] text-[#15803D]"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={effectiveAmt <= 0}
                onClick={() =>
                  onMarkPaidFromMatch(
                    latestMatchedCredit.matched_card_id!,
                    effectiveAmt,
                    latestMatchedCredit.matched_client_name || "Client"
                  )
                }
                className="w-full h-11 px-4 rounded-[14px] bg-[#16A34A] hover:bg-[#15803D] disabled:bg-slate-300 text-white font-bold text-[13.5px] flex items-center justify-center gap-2 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {latestMatchedCredit.matched_client_name}: {formatINR(effectiveAmt)} {t.markPaid}
                </span>
              </button>
            </div>
          );
        })()}

      {/* 3. Scannable Alert History */}
      <section className="space-y-2.5">
        {alerts.map((alert) => {
          const isExpanded = Boolean(expandedSmsIds[alert.id]);
          const { dateGroup, timeLabel } = formatRelativeDateTime(alert.created_at, language);

          const cardCls = alert.is_scam
            ? "border-[#FECACA] bg-[#FEF2F2]"
            : alert.category === "credit"
            ? "border-[#BBF7D0] bg-[#F0FDF4]"
            : alert.category === "charge"
            ? "border-[#FDE68A] bg-[#FFFBEB]"
            : "border-[#E2E8F0] bg-white";

          return (
            <div key={alert.id} className={`rounded-[16px] border p-3.5 space-y-2 ${cardCls}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {alert.is_scam ? (
                    <ShieldAlert className="w-4 h-4 text-[#DC2626] shrink-0" />
                  ) : alert.category === "credit" ? (
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                  ) : alert.category === "charge" ? (
                    <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
                  ) : (
                    <Info className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  )}
                  <span className="text-[11px] font-bold uppercase text-[#64748B]">
                    {alert.category}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {alert.amount !== null && (
                    <span className="text-[22px] leading-none font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatINR(alert.amount)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onSpeak(alert.speech_text || alert.plain_summary, { urgent: alert.is_scam })
                    }
                    aria-label={`Listen: ${alert.category}`}
                    className="w-8 h-8 rounded-full bg-white border border-[#E2E8F0] text-[#1D4ED8] flex items-center justify-center shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-[13px] font-medium text-[#0F172A] leading-relaxed">
                {alert.plain_summary}
              </p>

              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span>
                  {dateGroup}
                  {timeLabel ? ` • ${timeLabel}` : ""}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedSmsIds((prev) => ({ ...prev, [alert.id]: !prev[alert.id] }))
                  }
                  className="inline-flex items-center gap-1 font-semibold text-[#475569]"
                >
                  <span>{t.originalSmsLabel}</span>
                  {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              </div>

              {isExpanded && (
                <div className="text-[11px] font-mono text-[#475569] bg-white rounded-xl px-3 py-2 border border-[#E2E8F0]">
                  "{alert.raw_text}"
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Full-Screen Red "RUKO!" Scam Intervention Modal */}
      {rukoModalAlert && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0F172A]/75 backdrop-blur-sm flex items-center justify-center p-3 no-print"
        >
          <div className="w-full max-w-[392px] min-h-[520px] rounded-[24px] bg-[#DC2626] text-white p-6 border-2 border-[#FCA5A5] flex flex-col justify-between text-center animate-slideUp">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setRukoModalAlert(null)}
                aria-label={t.cancel}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 my-auto py-4">
              <div className="mx-auto w-20 h-20 rounded-full bg-white/15 border-2 border-[#FDE047] flex items-center justify-center">
                <ShieldAlert className="w-11 h-11 text-[#FDE047] animate-pulse" />
              </div>

              <h2 className="text-2xl font-extrabold tracking-tight leading-tight">
                {t.rukoScamHeadline}
              </h2>

              {rukoModalAlert.amount !== null && (
                <div className="inline-block px-4 py-1 rounded-full bg-black/25 text-[#FDE047] text-[22px] font-bold tabular-nums whitespace-nowrap">
                  {formatINR(rukoModalAlert.amount)}
                </div>
              )}

              <p className="text-sm font-semibold text-white leading-relaxed bg-black/20 rounded-2xl p-3.5 border border-white/15">
                {t.rukoScamExplain}
              </p>

              <p className="text-xs text-rose-100 leading-relaxed">{rukoModalAlert.plain_summary}</p>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() =>
                  onSpeak(rukoModalAlert.speech_text || rukoModalAlert.plain_summary, {
                    urgent: true,
                  })
                }
                className="w-full h-11 rounded-[14px] bg-white/15 hover:bg-white/25 border border-white/30 text-white font-bold text-xs flex items-center justify-center gap-2"
              >
                <Volume2 className="w-4 h-4" />
                <span>{t.replayWarning}</span>
              </button>

              <button
                type="button"
                onClick={() => setRukoModalAlert(null)}
                className="w-full h-12 rounded-[14px] bg-white hover:bg-rose-50 text-[#991B1B] font-extrabold text-sm transition-colors"
              >
                {t.rukoDismissBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
