import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Info,
  Search,
  ShieldAlert,
  ShieldCheck,
  Volume2,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { BankAlert, LanguageCode } from "../types";
import { formatINR, formatRelativeDateTime } from "../utils/format";
import { extractTextFromScreenshot } from "../utils/ocr";

interface BankTabProps {
  language: LanguageCode;
  alerts: BankAlert[];
  onAnalyzeSms: (smsText: string, question?: string) => Promise<BankAlert>;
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
  onAnalyzeSms,
  onMarkPaidFromMatch,
  onSpeak,
}) => {
  const t = TRANSLATIONS[language];
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState("");
  const [showExtractedAccordion, setShowExtractedAccordion] = useState(false);
  const [question, setQuestion] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [expandedSmsIds, setExpandedSmsIds] = useState<Record<number, boolean>>({});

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
      await onAnalyzeSms(target, question.trim() || undefined);
      setQuestion("");
    } finally {
      setAnalyzing(false);
    }
  };

  const processScreenshotFile = async (file: File | Blob) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const objUrl = URL.createObjectURL(file);
    setPreviewUrl(objUrl);
    setOcrError(null);
    setScanning(true);
    setScanProgress(5);
    setExtractedText("");

    try {
      const text = await extractTextFromScreenshot(file, (pct) => setScanProgress(pct));
      if (!text || text.replace(/[^A-Za-z0-9]/g, "").length < 6) {
        setOcrError(t.ocrRetryMsg);
        onSpeak(t.ocrRetryMsg);
        setShowExtractedAccordion(false);
        return;
      }
      setExtractedText(text);
      setShowExtractedAccordion(false);
      await handleAnalyzeText(text);
    } catch {
      setOcrError(t.ocrRetryMsg);
      onSpeak(t.ocrRetryMsg);
    } finally {
      setScanning(false);
    }
  };

  // Support Ctrl+V image paste anywhere on Bank tab
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            processScreenshotFile(blob);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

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
    <div className="space-y-3">
      {/* 1. Compact Visual Golden UPI Rule Strip + Guardian Summary */}
      <section className="rounded-2xl bg-[#0E3A35] text-[#FFFDF8] p-3 border border-[#E2B55A]/30 shadow-sm space-y-2">
        <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1.5 flex items-center gap-1.5 text-emerald-200 leading-snug">
            <span className="shrink-0">✅</span>
            <span>{t.upiRuleSafe}</span>
          </div>
          <div className="rounded-xl bg-rose-500/20 border border-rose-400/35 px-2.5 py-1.5 flex items-center gap-1.5 text-rose-200 leading-snug">
            <span className="shrink-0">🚫</span>
            <span>{t.upiRuleDanger}</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-[10.5px] font-semibold text-[#CBE3E0] px-0.5">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#FCD34D]" />
            <span>
              {scamCount} {t.guardianFraudsLabel}
            </span>
          </span>
          <span>•</span>
          <span>
            ⚠️ {chargeCount} {t.guardianChargesLabel}
          </span>
        </div>
      </section>

      {/* 2. Full-Width RED UPI COLLECT SCAM SHIELD */}
      {latestScam && (
        <div className="rounded-2xl bg-gradient-to-br from-[#B91C3C] to-[#881337] text-white p-4 shadow-xl ring-4 ring-[#F6C3CE] space-y-2.5 animate-scamPulse">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6 text-[#FCD34D] animate-pulse" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-[15px] tracking-wide leading-snug">
                {t.scamWarningTitle}
              </div>
              {latestScam.amount && (
                <div className="text-xs font-bold text-rose-100 tabular-nums mt-0.5">
                  {formatINR(latestScam.amount)}
                </div>
              )}
            </div>
          </div>

          <div className="bg-black/25 rounded-xl p-2.5 flex items-center gap-2 border border-white/15">
            <span className="text-sm font-extrabold text-[#FCD34D] shrink-0">✕</span>
            <span className="text-xs font-extrabold text-white leading-snug">
              {t.scamPinRule}
            </span>
          </div>

          <p className="text-xs font-semibold text-white/95 leading-relaxed">
            {latestScam.plain_summary}
          </p>

          <button
            type="button"
            onClick={() => onSpeak(latestScam.plain_summary, { urgent: true })}
            className="w-full h-11 px-4 rounded-xl bg-white hover:bg-rose-50 text-[#9F1239] font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <Volume2 className="w-4 h-4" />
            <span>{t.replayWarning}</span>
          </button>
        </div>
      )}

      {/* 3. Auto-Matched Credit 1-Tap Action Card */}
      {latestMatchedCredit && latestMatchedCredit.matched_card_id && (
        <div className="rounded-2xl bg-[#E9F7F1] border-2 border-[#0D7A52] p-3.5 shadow-md space-y-2.5 animate-slideUp">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#064E3B] font-extrabold text-sm">
              <CheckCircle2 className="w-5 h-5 text-[#0D7A52] shrink-0" />
              <span>{t.autoMatchedLabel}</span>
            </div>
            <span className="text-base font-extrabold text-[#0D7A52] tabular-nums">
              {formatINR(
                latestMatchedCredit.amount || latestMatchedCredit.matched_pending_amount || 0
              )}
            </span>
          </div>

          <div className="text-xs font-semibold text-[#065F46] leading-relaxed">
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
            className="w-full h-11 px-4 rounded-xl bg-[#0D7A52] hover:bg-[#096241] text-white font-extrabold text-xs shadow-sm flex items-center justify-center gap-2 transition-colors"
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

      {/* 4. Visual Screenshot Upload & Real Browser OCR Scanner (NO raw SMS box!) */}
      <div className="rounded-2xl bg-white border border-[#EAE3D7] p-3.5 shadow-[0_2px_8px_rgba(28,25,23,0.04)] space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#FCECE6] text-[#D94E28] flex items-center justify-center shrink-0">
            <Camera className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-extrabold text-[#1C1917] leading-snug">
            {t.bankShieldHeading}
          </h2>
        </div>

        {/* Dropzone / Upload Trigger */}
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

        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f && f.type.startsWith("image/")) {
              processScreenshotFile(f);
            }
          }}
          className={`rounded-2xl border-2 border-dashed p-4 text-center cursor-pointer transition-all ${
            isDragging
              ? "border-[#D94E28] bg-[#FFF1EE]"
              : "border-[#D8CEBE] hover:border-[#D94E28] bg-[#F7F4EE]"
          }`}
        >
          {previewUrl ? (
            <div className="space-y-2.5">
              <div className="relative mx-auto max-w-[200px] rounded-xl overflow-hidden border border-[#EAE3D7] bg-white shadow-sm">
                <img
                  src={previewUrl}
                  alt="Uploaded Bank Screenshot"
                  className="w-full max-h-36 object-contain"
                />
                {scanning && (
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#D94E28] via-[#FCD34D] to-[#0D7A52] animate-pulse" />
                )}
              </div>

              {scanning ? (
                <div className="space-y-1">
                  <div className="text-xs font-extrabold text-[#0E3A35]">
                    {t.ocrScanningText} {scanProgress}%
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#EAE3D7] overflow-hidden">
                    <div
                      className="h-full bg-[#D94E28] transition-all duration-200"
                      style={{ width: `${scanProgress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="text-[11px] font-bold text-[#D94E28]">{t.ocrUploadTitle}</div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5 py-1">
              <div className="w-11 h-11 rounded-2xl bg-white border border-[#EAE3D7] text-[#D94E28] flex items-center justify-center shadow-sm">
                <ImagePlus className="w-5 h-5" />
              </div>
              <div className="text-xs font-extrabold text-[#1C1917]">{t.ocrUploadTitle}</div>
              <div className="text-[11px] text-[#78716C]">{t.ocrUploadSub}</div>
            </div>
          )}
        </div>

        {/* OCR Retry Error */}
        {ocrError && (
          <div className="rounded-xl bg-[#FEF3C7] border border-[#F59E0B] p-2.5 text-xs font-bold text-[#92400E] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{ocrError}</span>
          </div>
        )}

        {/* Optional Question Input */}
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t.askQuestionPlaceholder}
          className="w-full rounded-xl border border-[#DFD5C5] bg-[#F7F4EE] focus:bg-white px-3 py-2 text-xs text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#D94E28]"
        />

        {/* Collapsible Extracted Text Accordion (ONLY shown after OCR succeeds) */}
        {extractedText && (
          <div className="rounded-xl border border-[#EAE3D7] bg-[#F7F4EE] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowExtractedAccordion((v) => !v)}
              className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-bold text-[#44403C]"
            >
              <span>{t.ocrExtractedAccordion}</span>
              {showExtractedAccordion ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
            {showExtractedAccordion && (
              <div className="p-2.5 pt-0 space-y-2">
                <textarea
                  rows={3}
                  value={extractedText}
                  onChange={(e) => setExtractedText(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD5C5] bg-white px-2.5 py-2 text-xs text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#D94E28]"
                />
                <button
                  type="button"
                  disabled={analyzing || !extractedText.trim()}
                  onClick={() => handleAnalyzeText(extractedText)}
                  className="w-full h-9 rounded-xl bg-[#0E3A35] hover:bg-[#134741] text-white font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{t.ocrAnalyzeExtractedBtn}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Quick Sample Alert Chips */}
        <div className="pt-1 border-t border-[#EAE3D7] space-y-1.5">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#78716C]">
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
                    ? "bg-[#FDF0F2] border-[#F6C3CE] text-[#B91C3C] hover:bg-[#FADBE0]"
                    : chip.id === "credit"
                    ? "bg-[#E9F7F1] border-[#B7E4D1] text-[#0D7A52] hover:bg-[#D1EFE3]"
                    : "bg-[#FEF3C7] border-[#F59E0B]/40 text-[#92400E] hover:bg-[#FDE68A]"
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
            ? "border-[#F6C3CE] bg-[#FDF0F2]"
            : alert.category === "credit"
            ? "border-[#B7E4D1] bg-[#E9F7F1]"
            : alert.category === "charge"
            ? "border-[#F59E0B]/40 bg-[#FFFBEB]"
            : "border-[#C7D5F7] bg-[#EEF2FC]";

          const iconEl = alert.is_scam ? (
            <ShieldAlert className="w-4 h-4 text-[#B91C3C] shrink-0" />
          ) : alert.category === "credit" ? (
            <CheckCircle2 className="w-4 h-4 text-[#0D7A52] shrink-0" />
          ) : alert.category === "charge" ? (
            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#2447A8] shrink-0" />
          );

          return (
            <div
              key={alert.id}
              className={`rounded-2xl border p-3.5 shadow-[0_2px_8px_rgba(28,25,23,0.04)] space-y-2 ${cardCls}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {iconEl}
                  <span className="text-[11px] font-extrabold uppercase text-[#44403C]">
                    {alert.category}
                  </span>
                  {alert.amount !== null && (
                    <span className="text-base font-extrabold text-[#1C1917] tabular-nums">
                      {formatINR(alert.amount)}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSpeak(alert.plain_summary, { urgent: alert.is_scam })}
                  aria-label={t.listenAloud}
                  className="w-9 h-9 rounded-full bg-white border border-[#EAE3D7] hover:bg-[#FCECE6] text-[#D94E28] flex items-center justify-center shrink-0 shadow-sm transition-colors"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs font-semibold text-[#1C1917] leading-relaxed">
                {alert.plain_summary}
              </p>

              <div className="flex items-center justify-between text-[10px] text-[#78716C] pt-0.5">
                <span>
                  {dateGroup}
                  {timeLabel ? ` • ${timeLabel}` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => toggleOriginalSms(alert.id)}
                  className="inline-flex items-center gap-1 font-bold text-[#44403C] hover:text-[#1C1917]"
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
                <div className="text-[11px] font-mono text-[#57534E] bg-white rounded-xl px-3 py-2 border border-[#EAE3D7]">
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
