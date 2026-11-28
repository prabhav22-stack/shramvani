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
  ShieldCheck,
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

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkProgress, setCheckProgress] = useState(0);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [showPasteSms, setShowPasteSms] = useState(false);
  const [pastedSmsText, setPastedSmsText] = useState("");
  const [rukoModalAlert, setRukoModalAlert] = useState<BankAlert | null>(null);
  const [expandedSmsIds, setExpandedSmsIds] = useState<Record<number, boolean>>({});
  const [editingCreditAmt, setEditingCreditAmt] = useState(false);
  const [creditAmtInput, setCreditAmtInput] = useState("");
  const [alertAmtOverrides, setAlertAmtOverrides] = useState<Record<number, number>>({});
  const [editingAlertId, setEditingAlertId] = useState<number | null>(null);
  const [editingAlertDraft, setEditingAlertDraft] = useState("");

  useEffect(() => {
    // Lazily warm up OCR worker in the background when user opens Bank tab
    prewarmOcrWorker().catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleAnalyzeText = async (textToUse: string) => {
    const target = textToUse.trim();
    if (!target) return;
    setAnalyzing(true);
    try {
      const alert = await onAnalyzeSms(target, question.trim() || undefined);
      if (alert.category === "not_bank") {
        setNoticeMsg(alert.plain_summary);
      } else {
        setNoticeMsg(null);
      }
      if (alert.is_scam) {
        setRukoModalAlert(alert);
      }
      setQuestion("");
    } finally {
      setAnalyzing(false);
    }
  };

  const processScreenshotFile = async (file: File | Blob) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const objUrl = URL.createObjectURL(file);
    setPreviewUrl(objUrl);
    setNoticeMsg(null);
    setChecking(true);
    setCheckProgress(8);

    try {
      if (apiKeySet && onAnalyzeImage) {
        setCheckProgress(35);
        const imageBase64 = await blobToBase64(file);
        setCheckProgress(75);
        const alert = await onAnalyzeImage({
          image_base64: imageBase64,
          mime_type: file.type || "image/png",
          question: question.trim() || undefined,
        });
        setCheckProgress(100);
        if (alert.category === "not_bank") {
          setNoticeMsg(alert.plain_summary);
        }
        if (alert.is_scam) {
          setRukoModalAlert(alert);
        }
        setQuestion("");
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

  const scamCount = alerts.filter((a) => a.is_scam).length;
  const chargeCount = alerts.filter((a) => a.category === "charge").length;

  return (
    <div className="space-y-3.5">
      {/* 1. Compact Visual Golden UPI Rule Strip + Guardian Summary */}
      <section className="rounded-[16px] bg-white text-[#0F172A] p-3 border border-[#E2E8F0] shadow-[0_4px_14px_rgba(15,23,42,0.04)] space-y-2">
        <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
          <div className="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] px-2.5 py-2 flex items-center gap-1.5 text-[#15803D] leading-snug">
            <span className="shrink-0">✅</span>
            <span>{t.upiRuleSafe}</span>
          </div>
          <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-2 flex items-center gap-1.5 text-[#DC2626] leading-snug">
            <span className="shrink-0">🚫</span>
            <span>{t.upiRuleDanger}</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569] px-1">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
            <span>
              {scamCount} {t.guardianFraudsLabel}
            </span>
          </span>
          <span className="text-[#CBD5E1]">•</span>
          <span>
            ⚠️ {chargeCount} {t.guardianChargesLabel}
          </span>
        </div>
      </section>

      {/* 2. Full-Width RED UPI COLLECT SCAM SHIELD */}
      {latestScam && (
        <div className="rounded-[16px] bg-gradient-to-br from-[#DC2626] to-[#991B1B] text-white p-4 shadow-xl ring-4 ring-[#FECACA] space-y-2.5 animate-scamPulse">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6 text-[#FDE047] animate-pulse" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-[15px] tracking-wide leading-snug">
                {t.scamWarningTitle}
              </div>
              {latestScam.amount !== null && (
                <div className="text-xs font-bold text-rose-100 tabular-nums whitespace-nowrap mt-0.5">
                  {formatINR(latestScam.amount)}
                </div>
              )}
            </div>
          </div>

          <div className="bg-black/25 rounded-xl p-2.5 flex items-center gap-2 border border-white/15">
            <span className="text-sm font-extrabold text-[#FDE047] shrink-0">✕</span>
            <span className="text-xs font-extrabold text-white leading-snug">
              {t.scamPinRule}
            </span>
          </div>

          <p className="text-xs font-semibold text-white/95 leading-relaxed">
            {latestScam.plain_summary}
          </p>

          <button
            type="button"
            onClick={() =>
              onSpeak(latestScam.speech_text || latestScam.plain_summary, { urgent: true })
            }
            className="w-full h-11 px-4 rounded-[12px] bg-white hover:bg-rose-50 text-[#B91C1C] font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <Volume2 className="w-4 h-4" />
            <span>{t.replayWarning}</span>
          </button>
        </div>
      )}

      {/* 3. Auto-Matched Credit 1-Tap Action Card (with 1-tap inline Edit Amount) */}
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
            <div className="rounded-[16px] bg-[#F0FDF4] border-2 border-[#16A34A] p-3.5 shadow-md space-y-2.5 animate-slideUp">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#15803D] font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
                  <span>{t.autoMatchedLabel}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {editingCreditAmt ? (
                    <div className="flex items-center gap-1 bg-white border border-[#16A34A] rounded-lg px-2 py-0.5">
                      <span className="text-xs font-bold text-[#15803D]">₹</span>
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
                        className="w-16 text-right font-extrabold text-sm text-[#0F172A] bg-transparent focus:outline-none tabular-nums"
                      />
                    </div>
                  ) : (
                    <>
                      <span className="text-base font-extrabold text-[#16A34A] tabular-nums whitespace-nowrap">
                        {formatINR(effectiveAmt)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCreditAmtInput(String(Math.round(defaultAmt)));
                          setEditingCreditAmt(true);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#BBF7D0] text-[10px] font-bold text-[#15803D] hover:bg-[#DCFCE7]"
                      >
                        <Edit3 className="w-2.5 h-2.5" />
                        <span>{t.editAmountBtn}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="text-xs font-medium text-[#166534] leading-relaxed">
                {latestMatchedCredit.matched_client_name} — {latestMatchedCredit.plain_summary}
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
                className="w-full h-11 px-4 rounded-[12px] bg-[#16A34A] hover:bg-[#15803D] disabled:bg-slate-300 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {latestMatchedCredit.matched_client_name}:{" "}
                  <span className="whitespace-nowrap">{formatINR(effectiveAmt)}</span> {t.markPaid}
                </span>
              </button>
            </div>
          );
        })()}

      {/* 4. Clean, Zero-Jargon Screenshot Upload Card */}
      <div className="rounded-[16px] bg-white border border-[#E2E8F0] p-4 shadow-[0_4px_14px_rgba(15,23,42,0.05)] space-y-3">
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

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={checking || analyzing}
          className="w-full rounded-[16px] border border-[#E2E8F0] hover:border-[#1D4ED8]/50 bg-[#F8FAFC] hover:bg-[#EFF6FF]/40 p-4 text-center transition-all flex flex-col items-center gap-2"
        >
          {previewUrl ? (
            <div className="w-full space-y-2.5">
              <div className="relative mx-auto max-w-[200px] rounded-xl overflow-hidden border border-[#E2E8F0] bg-white shadow-sm">
                <img
                  src={previewUrl}
                  alt="Uploaded Screenshot"
                  className="w-full max-h-36 object-contain"
                />
              </div>

              {checking ? (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#1D4ED8]">
                    {t.ocrScanningText} {checkProgress}%
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                    <div
                      className="h-full bg-[#1D4ED8] transition-all duration-200"
                      style={{ width: `${checkProgress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[12px] bg-[#1D4ED8] text-white text-xs font-bold shadow-sm">
                  <ImagePlus className="w-4 h-4" />
                  <span>{t.ocrUploadTitle}</span>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shadow-sm">
                <ImagePlus className="w-6 h-6" />
              </div>
              <div className="text-sm font-bold text-[#0F172A]">{t.ocrUploadTitle}</div>
              <div className="text-xs text-[#64748B] max-w-[260px] leading-snug">
                {t.ocrUploadSub}
              </div>
            </>
          )}
        </button>

        {/* Honest Non-Bank / Clarity Feedback Banner */}
        {noticeMsg && (
          <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3 text-xs font-semibold text-[#92400E] flex items-start gap-2 animate-slideUp">
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <span className="leading-relaxed">{noticeMsg}</span>
          </div>
        )}

        {/* Paste SMS Toggle Action + Optional Question Row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPasteSms((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 shrink-0 transition-colors ${
              showPasteSms
                ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                : "bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#1D4ED8] border-[#E2E8F0]"
            }`}
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>{t.pasteSmsBtn}</span>
          </button>

          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t.askQuestionPlaceholder}
            className="flex-1 min-w-0 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>

        {/* Collapsible Direct Paste SMS Input Drawer */}
        {showPasteSms && (
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 space-y-2 animate-slideUp">
            <textarea
              rows={3}
              value={pastedSmsText}
              onChange={(e) => setPastedSmsText(e.target.value)}
              placeholder={t.pasteSmsPlaceholder}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasteSms(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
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

        {/* Quick 1-Tap Sample Alert Cards */}
        <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748B]">
            {t.ocrSampleHeading}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                disabled={analyzing}
                onClick={() => handleAnalyzeText(chip.sms)}
                className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-colors flex items-center gap-1 ${
                  chip.id === "scam"
                    ? "bg-[#FEF2F2] border-[#FECACA] text-[#DC2626] hover:bg-[#FEE2E2]"
                    : chip.id === "credit"
                    ? "bg-[#F0FDF4] border-[#BBF7D0] text-[#16A34A] hover:bg-[#DCFCE7]"
                    : "bg-[#FFFBEB] border-[#FDE68A] text-[#D97706] hover:bg-[#FEF3C7]"
                }`}
              >
                <span>{chip.icon}</span>
                <span>{chip.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 5. Plain-Language Alert History */}
      <div className="space-y-2.5">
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

          const iconEl = alert.is_scam ? (
            <ShieldAlert className="w-4 h-4 text-[#DC2626] shrink-0" />
          ) : alert.category === "credit" ? (
            <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
          ) : alert.category === "charge" ? (
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#1D4ED8] shrink-0" />
          );

          return (
            <div
              key={alert.id}
              className={`rounded-[16px] border p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.03)] space-y-2 ${cardCls}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {iconEl}
                  <span className="text-[11px] font-bold uppercase text-[#475569]">
                    {alert.category}
                  </span>
                  {editingAlertId === alert.id ? (
                    <div className="flex items-center gap-1 bg-white border border-[#1D4ED8] rounded-lg px-2 py-0.5">
                      <span className="text-xs font-bold text-[#1D4ED8]">₹</span>
                      <input
                        type="number"
                        autoFocus
                        value={editingAlertDraft}
                        onChange={(e) => setEditingAlertDraft(e.target.value)}
                        onBlur={() => {
                          const parsed = Number(editingAlertDraft);
                          if (Number.isFinite(parsed) && parsed > 0) {
                            setAlertAmtOverrides((prev) => ({ ...prev, [alert.id]: parsed }));
                          }
                          setEditingAlertId(null);
                        }}
                        className="w-16 text-right font-extrabold text-sm text-[#0F172A] bg-transparent focus:outline-none tabular-nums"
                      />
                    </div>
                  ) : (
                    (alertAmtOverrides[alert.id] ?? alert.amount) !== null && (
                      <div className="inline-flex items-center gap-1.5">
                        <span className="text-base font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap">
                          {formatINR((alertAmtOverrides[alert.id] ?? alert.amount) || 0)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAlertDraft(
                              String(Math.round((alertAmtOverrides[alert.id] ?? alert.amount) || 0))
                            );
                            setEditingAlertId(alert.id);
                          }}
                          aria-label={t.editAmountBtn}
                          className="p-1 rounded-full bg-white/80 border border-[#E2E8F0] text-[#475569] hover:text-[#1D4ED8]"
                        >
                          <Edit3 className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onSpeak(alert.speech_text || alert.plain_summary, { urgent: alert.is_scam })
                  }
                  aria-label={`Listen: ${alert.category}`}
                  className="w-9 h-9 rounded-full bg-white border border-[#E2E8F0] hover:border-[#1D4ED8] text-[#1D4ED8] flex items-center justify-center shrink-0 shadow-sm transition-colors"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs font-medium text-[#0F172A] leading-relaxed">
                {alert.plain_summary}
              </p>

              <div className="flex items-center justify-between text-[10px] text-[#64748B] pt-0.5">
                <span>
                  {dateGroup}
                  {timeLabel ? ` • ${timeLabel}` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => toggleOriginalSms(alert.id)}
                  className="inline-flex items-center gap-1 font-bold text-[#475569] hover:text-[#0F172A]"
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
                <div className="text-[11px] font-mono text-[#475569] bg-white rounded-xl px-3 py-2 border border-[#E2E8F0]">
                  "{alert.raw_text}"
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Phase 4: Full-Screen High-Contrast Red "RUKO!" Scam Intervention Modal */}
      {rukoModalAlert && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0F172A]/75 backdrop-blur-sm flex items-center justify-center p-3 no-print"
        >
          <div className="w-full max-w-[392px] min-h-[540px] rounded-[28px] bg-gradient-to-b from-[#DC2626] via-[#B91C1C] to-[#7F1D1D] text-white p-6 shadow-2xl border-2 border-[#FCA5A5] flex flex-col justify-between text-center animate-slideUp">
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
              <div className="mx-auto w-20 h-20 rounded-full bg-white/15 border-2 border-[#FDE047] flex items-center justify-center shadow-lg">
                <ShieldAlert className="w-11 h-11 text-[#FDE047] animate-pulse" />
              </div>

              <h2 className="text-2xl font-extrabold tracking-tight leading-tight">
                {t.rukoScamHeadline}
              </h2>

              {rukoModalAlert.amount !== null && (
                <div className="inline-block px-4 py-1 rounded-full bg-black/30 text-[#FDE047] text-lg font-extrabold tabular-nums whitespace-nowrap">
                  {formatINR(rukoModalAlert.amount)}
                </div>
              )}

              <p className="text-sm font-semibold text-white/95 leading-relaxed bg-black/20 rounded-2xl p-3.5 border border-white/15">
                {t.rukoScamExplain}
              </p>

              <p className="text-xs text-rose-100 leading-relaxed">
                {rukoModalAlert.plain_summary}
              </p>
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
                className="w-full h-13 py-3.5 rounded-[14px] bg-white hover:bg-rose-50 text-[#991B1B] font-extrabold text-sm shadow-lg transition-colors"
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
