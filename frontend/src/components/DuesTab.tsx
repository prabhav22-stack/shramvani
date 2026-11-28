import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  Image as ImageIcon,
  MessageCircle,
  Printer,
  ShieldCheck,
  Volume2,
  X,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { ClientDueSummary, DuesResponse, LanguageCode, WorkerProfile } from "../types";
import {
  buildLocalizedWhatsAppBill,
  formatINR,
  getTradeMeta,
  getWeekdayShorts,
} from "../utils/format";
import { generateParchiPng, shareOrDownloadParchiPng } from "../utils/parchi";

interface DuesTabProps {
  language: LanguageCode;
  dues: DuesResponse | null;
  workerProfile: WorkerProfile;
  activeSettlementCardId: number | null;
  onClearSettlementTrigger: () => void;
  onMarkPaid: (cardId: number, amount: number) => Promise<void>;
  onSaveProfile?: (profile: WorkerProfile) => Promise<void> | void;
  onSpeak: (text: string) => void;
}

const ScannableUpiQr: React.FC<{ value: string }> = ({ value }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: 160,
      margin: 1,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value]);

  if (!qrDataUrl) {
    return (
      <div className="w-24 h-24 rounded-xl border border-[#E2E8F0] bg-white flex items-center justify-center text-[10px] text-[#64748B] shrink-0">
        QR...
      </div>
    );
  }

  return (
    <img
      src={qrDataUrl}
      alt="Scannable UPI Payment QR Code"
      className="w-24 h-24 rounded-xl border border-[#E2E8F0] bg-white p-1 shrink-0"
    />
  );
};

export const DuesTab: React.FC<DuesTabProps> = ({
  language,
  dues,
  workerProfile,
  activeSettlementCardId,
  onClearSettlementTrigger,
  onMarkPaid,
  onSaveProfile,
  onSpeak,
}) => {
  const t = TRANSLATIONS[language];
  const [passbookSheetOpen, setPassbookSheetOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<ClientDueSummary | null>(null);
  const [waMode, setWaMode] = useState<"polite" | "detailed">("detailed");
  const [payMode, setPayMode] = useState<"full" | "partial">("full");
  const [payInputAmount, setPayInputAmount] = useState<string>("");
  const [markingPaid, setMarkingPaid] = useState(false);
  const [upiNameDraft, setUpiNameDraft] = useState(workerProfile.name);
  const [upiIdDraft, setUpiIdDraft] = useState(workerProfile.upiId);
  const [profileSavedFlag, setProfileSavedFlag] = useState(false);
  const [parchiBusy, setParchiBusy] = useState(false);
  const [parchiDoneLabel, setParchiDoneLabel] = useState<string | null>(null);

  useEffect(() => {
    setUpiNameDraft(workerProfile.name);
    setUpiIdDraft(workerProfile.upiId);
  }, [workerProfile]);

  useEffect(() => {
    if (selectedClient) {
      setPayMode("full");
      setPayInputAmount(String(Math.max(0, Math.round(selectedClient.net_pending))));
      setParchiDoneLabel(null);
    }
  }, [selectedClient]);

  const pendingClients = useMemo(
    () => (dues ? dues.clients.filter((c) => c.net_pending > 0) : []),
    [dues]
  );

  const totalVerifiedDays = useMemo(() => {
    if (!dues) return 0;
    return Math.round(dues.clients.reduce((sum, c) => sum + c.total_days, 0) * 10) / 10;
  }, [dues]);

  const openModalWithSpeech = (client: ClientDueSummary) => {
    setSelectedClient(client);
    const speech =
      language === "hi" || language === "hinglish"
        ? `${client.client_name} का हिसाब, ${client.total_days} दिन काम के ${Math.round(
            client.total_earnings
          )} रुपये, सामान ${Math.round(client.total_parts)} रुपये, खर्ची ${Math.round(
            client.total_advances
          )} रुपये घटाकर, कुल ₹${Math.round(client.net_pending)} बाकी हैं।`
        : `${client.client_name}: ${client.total_days} ${t.perDayUnit} ₹${Math.round(
            client.total_earnings
          )}, ${t.badgeParts} ₹${Math.round(client.total_parts)}, ${t.badgeAdvance} ₹${Math.round(
            client.total_advances
          )}. ${t.netPendingDueLabel}: ₹${Math.round(client.net_pending)}.`;
    onSpeak(speech);
  };

  useEffect(() => {
    if (activeSettlementCardId && dues) {
      const found = dues.clients.find((c) => c.card_id === activeSettlementCardId);
      if (found) {
        openModalWithSpeech(found);
      }
      onClearSettlementTrigger();
    }
  }, [activeSettlementCardId, dues]);

  const handleDownloadPassbook = () => {
    if (!dues) return;
    const pb = dues.income_passbook;
    const lines = [
      "============================================",
      "       SHRAMVANI VERIFIED INCOME PASSBOOK   ",
      "       Passbook ID: SV-2026-IN              ",
      "============================================",
      `Worker            : ${workerProfile.name || "ShramVani Worker"}`,
      `Trade             : ${workerProfile.trade || "Karigar"}`,
      `UPI ID            : ${workerProfile.upiId || "rajesh@upi"}`,
      `Period            : ${pb.month_label}`,
      `Confirmed Earnings: ${formatINR(pb.total_confirmed_earnings)}`,
      `Parts Reimbursed  : ${formatINR(pb.total_parts_reimbursed)}`,
      `Verified Jobs     : ${pb.total_verified_jobs}`,
      `Active Clients    : ${pb.active_clients}`,
      "--------------------------------------------",
      "CLIENT-WISE SUMMARY:",
      ...dues.clients.map(
        (c) =>
          `- ${c.client_name} (${c.trade}): Earned ${formatINR(
            c.total_earnings
          )}, Pending ${formatINR(c.net_pending)}`
      ),
      "============================================",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ShramVani_Income_Passbook.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const buildWhatsAppData = (client: ClientDueSummary) => {
    const amt = Math.max(0, Math.round(client.net_pending));
    const upiId = (workerProfile.upiId || "rajesh@upi").trim();
    const payee = encodeURIComponent(workerProfile.name || "ShramVaniWorker");
    const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${payee}&am=${amt}&cu=INR`;
    const msg = buildLocalizedWhatsAppBill(client, upiLink, waMode, language);
    const waHref = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    return { amt, upiId, upiLink, msg, waHref };
  };

  const handleMarkPaidClick = async () => {
    if (!selectedClient || selectedClient.net_pending <= 0) return;
    const payAmt =
      payMode === "partial"
        ? Math.min(selectedClient.net_pending, Math.max(0, Number(payInputAmount) || 0))
        : selectedClient.net_pending;
    if (payAmt <= 0) return;

    setMarkingPaid(true);
    try {
      await onMarkPaid(selectedClient.card_id, payAmt);
      onSpeak(`${selectedClient.client_name}: ₹${Math.round(payAmt)} ${t.badgePaid}.`);
      setSelectedClient(null);
    } finally {
      setMarkingPaid(false);
    }
  };

  const pb = dues?.income_passbook;
  const weekdays = useMemo(() => getWeekdayShorts(language), [language]);

  return (
    <div className="space-y-4">
      {/* Single Clean Header Row: Pending Heading + "My Passbook & UPI" Sheet Trigger */}
      <div className="flex items-center justify-between gap-2 no-print">
        <h2 className="text-[13px] font-bold uppercase tracking-wider text-[#64748B]">
          {t.pendingDuesHeading}
        </h2>
        <button
          type="button"
          onClick={() => {
            setProfileSavedFlag(false);
            setPassbookSheetOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[12px] font-semibold text-[#1D4ED8] transition-colors shrink-0"
        >
          <Award className="w-3.5 h-3.5" />
          <span>{t.myPassbookUpiBtn}</span>
        </button>
      </div>

      {/* Focused Collection Cards (ONLY pending clients, crisp 1px borders, bold ₹) */}
      <section className="space-y-3 no-print">
        {pendingClients.map((client) => {
          const tradeMeta = getTradeMeta(client.trade, language);
          return (
            <div
              key={client.card_id}
              className="rounded-[16px] bg-white border border-[#E2E8F0] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[16px] font-semibold text-[#0F172A] truncate">
                    {client.client_name}
                  </div>
                  <div className="text-[13px] text-[#64748B] truncate mt-0.5">
                    {tradeMeta.label} • {formatINR(client.daily_rate)}/{t.perDayUnit} •{" "}
                    {client.total_days} {t.perDayUnit}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-[24px] leading-none font-bold text-[#D97706] tabular-nums whitespace-nowrap">
                    {formatINR(client.net_pending)}
                  </div>
                  <button
                    type="button"
                    aria-label={`Listen: ${client.client_name}`}
                    onClick={() => {
                      const msg =
                        language === "en"
                          ? `${client.client_name}: ₹${Math.round(client.net_pending)} pending.`
                          : `${client.client_name} का कुल ₹${Math.round(client.net_pending)} बाकी है।`;
                      onSpeak(msg);
                    }}
                    className="w-8 h-8 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openModalWithSpeech(client)}
                className="w-full h-11 px-4 rounded-[14px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-[13.5px] flex items-center justify-center gap-2 transition-colors"
              >
                <span>{t.viewBillAction}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          );
        })}

        {pendingClients.length === 0 && (
          <div className="rounded-[16px] bg-white border border-[#E2E8F0] p-8 text-center space-y-2">
            <CheckCircle2 className="w-9 h-9 text-[#16A34A] mx-auto" />
            <div className="text-[16px] font-semibold text-[#0F172A]">{t.noPendingDuesTitle}</div>
          </div>
        )}
      </section>

      {/* Printable Income Sheet (Hidden on screen, visible on Ctrl+P) */}
      {pb && dues && (
        <div className="hidden print-only-sheet p-6 bg-white text-slate-900 border border-slate-300 rounded-xl">
          <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-4">
            <div>
              <h1 className="text-2xl font-extrabold">ShramVani — Verified Income Statement</h1>
              <p className="text-xs text-slate-600">
                {workerProfile.name || "ShramVani Worker"} ({workerProfile.trade || "Karigar"}) •
                Passbook ID: SV-2026-IN • {pb.month_label}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs font-bold uppercase text-emerald-700">Verified Record</div>
              <div className="text-lg font-extrabold tabular-nums">
                {formatINR(pb.total_confirmed_earnings)}
              </div>
            </div>
          </div>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-300 text-slate-600">
                <th className="py-2">Client</th>
                <th className="py-2 text-right">Earned</th>
                <th className="py-2 text-right">Parts</th>
                <th className="py-2 text-right">Advance</th>
                <th className="py-2 text-right">Pending</th>
              </tr>
            </thead>
            <tbody>
              {dues.clients.map((c) => (
                <tr key={c.card_id} className="border-b border-slate-200">
                  <td className="py-2 font-bold">{c.client_name}</td>
                  <td className="py-2 text-right tabular-nums">{formatINR(c.total_earnings)}</td>
                  <td className="py-2 text-right tabular-nums">{formatINR(c.total_parts)}</td>
                  <td className="py-2 text-right tabular-nums">{formatINR(c.total_advances)}</td>
                  <td className="py-2 text-right font-bold tabular-nums">
                    {formatINR(c.net_pending)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Dedicated Passbook & Worker UPI ID Bottom Sheet */}
      {passbookSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex items-end justify-center no-print"
          onClick={() => setPassbookSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[408px] max-h-[86dvh] bg-[#F8FAFC] rounded-t-[24px] border-t border-x border-[#E2E8F0] flex flex-col animate-slideUp overflow-hidden"
          >
            <div className="bg-white px-4 pt-2.5 pb-3 border-b border-[#E2E8F0] shrink-0 space-y-2">
              <div className="w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto" />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="w-4.5 h-4.5 text-[#1D4ED8]" />
                  <span className="font-bold text-[16px] text-[#0F172A]">{t.myPassbookUpiBtn}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPassbookSheetOpen(false)}
                  className="p-2 rounded-full bg-[#F1F5F9] text-[#475569]"
                  aria-label={t.cancel}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              {/* Income Passbook Card */}
              {pb && (
                <div className="rounded-[16px] bg-white border border-[#E2E8F0] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[13px] text-[#64748B]">{t.incomePassbookTitle}</div>
                      <div className="text-[28px] leading-tight font-bold text-[#16A34A] tabular-nums mt-0.5">
                        {formatINR(pb.total_confirmed_earnings)}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] text-[11px] font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {t.verifiedLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-[#E2E8F0]">
                    <div className="rounded-xl bg-[#F8FAFC] py-2 px-1 border border-[#E2E8F0]">
                      <div className="text-[11px] text-[#64748B]">{t.jobsLabel}</div>
                      <div className="text-[15px] font-bold text-[#0F172A] tabular-nums">
                        {pb.total_verified_jobs}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#F8FAFC] py-2 px-1 border border-[#E2E8F0]">
                      <div className="text-[11px] text-[#64748B]">{t.clientsLabel}</div>
                      <div className="text-[15px] font-bold text-[#1D4ED8] tabular-nums">
                        {pb.active_clients}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#F8FAFC] py-2 px-1 border border-[#E2E8F0]">
                      <div className="text-[11px] text-[#64748B]">{t.perDayUnit}</div>
                      <div className="text-[15px] font-bold text-[#0F172A] tabular-nums">
                        {totalVerifiedDays}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadPassbook}
                      className="flex-1 h-10 px-3 rounded-[12px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-[12.5px] flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-4 h-4" />
                      <span>{t.downloadReceipt}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="h-10 px-3.5 rounded-[12px] bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] text-[#0F172A] font-bold text-[12.5px] flex items-center gap-1.5"
                    >
                      <Printer className="w-4 h-4" />
                      <span>{t.printPassbook}</span>
                    </button>
                  </div>

                  <div className="text-[12px] text-[#64748B] leading-snug pt-1">
                    {t.loanKycFooter}
                  </div>
                </div>
              )}

              {/* Worker Profile & UPI Setup Form */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (onSaveProfile) {
                    await onSaveProfile({
                      ...workerProfile,
                      name: upiNameDraft.trim(),
                      upiId: upiIdDraft.trim() || "rajesh@upi",
                    });
                  }
                  setProfileSavedFlag(true);
                }}
                className="rounded-[16px] bg-white border border-[#E2E8F0] p-4 space-y-3"
              >
                <div className="text-[15px] font-semibold text-[#0F172A]">{t.profileTitle}</div>
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#64748B] mb-1">
                      {t.profileNameLabel}
                    </label>
                    <input
                      type="text"
                      value={upiNameDraft}
                      onChange={(e) => {
                        setProfileSavedFlag(false);
                        setUpiNameDraft(e.target.value);
                      }}
                      placeholder="e.g. Rajesh Mistri"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#64748B] mb-1">
                      {t.profileUpiLabel}
                    </label>
                    <input
                      type="text"
                      value={upiIdDraft}
                      onChange={(e) => {
                        setProfileSavedFlag(false);
                        setUpiIdDraft(e.target.value);
                      }}
                      placeholder="e.g. rajesh@upi"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-[#0F172A]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full h-11 rounded-[14px] bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-[13.5px] transition-colors"
                >
                  {profileSavedFlag ? "✓ Saved" : t.profileSaveBtn}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Settlement Modal (QR + Parchi PNG + WhatsApp + Mark Paid) */}
      {selectedClient &&
        (() => {
          const { amt, upiId, upiLink, msg, waHref } = buildWhatsAppData(selectedClient);
          const tradeMeta = getTradeMeta(selectedClient.trade, language);
          const filledDays = Math.min(7, Math.ceil(selectedClient.total_days));
          const hasHalf = selectedClient.total_days % 1 >= 0.4;

          return (
            <div className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex items-end justify-center no-print">
              <div className="w-full max-w-[408px] bg-[#F8FAFC] rounded-t-[24px] border-t border-x border-[#E2E8F0] overflow-hidden max-h-[90dvh] flex flex-col animate-slideUp">
                <div className="bg-white text-[#0F172A] px-4 py-3 flex items-center justify-between gap-2 shrink-0 border-b border-[#E2E8F0]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[16px] truncate">
                        {selectedClient.client_name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[10.5px] font-bold text-[#1D4ED8]">
                        {tradeMeta.label}
                      </span>
                    </div>
                    <div className="text-[12px] text-[#64748B] mt-0.5">{t.receiptSubtitle}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openModalWithSpeech(selectedClient)}
                      className="w-9 h-9 rounded-full bg-[#F0FDFA] border border-[#99F6E4] text-[#0D9488] flex items-center justify-center"
                      aria-label={t.listenAloud}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedClient(null)}
                      className="w-9 h-9 rounded-full bg-[#F1F5F9] text-[#475569] flex items-center justify-center"
                      aria-label={t.cancel}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-4 space-y-3 overflow-y-auto flex-1">
                  {/* Attendance Dot Strip */}
                  <div className="rounded-[14px] bg-white border border-[#E2E8F0] px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#64748B] uppercase">
                      {t.attendanceLabel}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {weekdays.map((dayName, idx) => {
                        const isFull =
                          idx < Math.floor(selectedClient.total_days) ||
                          (idx < filledDays && !hasHalf);
                        const isHalf = idx === Math.floor(selectedClient.total_days) && hasHalf;
                        return (
                          <div key={idx} className="flex flex-col items-center gap-0.5">
                            <span
                              className={`text-[10px] leading-none ${
                                isFull
                                  ? "text-[#16A34A]"
                                  : isHalf
                                  ? "text-[#D97706]"
                                  : "text-[#CBD5E1]"
                              }`}
                            >
                              {isFull ? "●" : isHalf ? "◐" : "○"}
                            </span>
                            <span className="text-[9px] font-semibold text-[#64748B]">
                              {dayName}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Breakdown */}
                  <div className="rounded-[16px] bg-white border border-[#E2E8F0] p-3.5 space-y-2 text-[13px]">
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">
                        {t.badgeEarned} ({selectedClient.total_days} {t.perDayUnit} @{" "}
                        {formatINR(selectedClient.daily_rate)})
                      </span>
                      <span className="font-bold text-[#16A34A] tabular-nums">
                        +{formatINR(selectedClient.total_earnings)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">{t.badgeParts}</span>
                      <span className="font-bold text-[#D97706] tabular-nums">
                        +{formatINR(selectedClient.total_parts)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">{t.badgeAdvance}</span>
                      <span className="font-bold text-[#DC2626] tabular-nums">
                        -{formatINR(selectedClient.total_advances)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-dashed border-[#E2E8F0] flex justify-between items-baseline">
                      <span className="font-semibold text-[#0F172A]">{t.netPendingDueLabel}</span>
                      <span className="text-[24px] font-bold text-[#0F172A] tabular-nums">
                        {formatINR(selectedClient.net_pending)}
                      </span>
                    </div>
                  </div>

                  {/* Scannable UPI QR */}
                  <div className="rounded-[16px] bg-white border border-[#E2E8F0] p-3 flex items-center gap-3">
                    <ScannableUpiQr value={upiLink} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-[11px] font-bold truncate max-w-full">
                        {upiId}
                      </span>
                      <div className="text-[16px] font-bold text-[#0F172A] tabular-nums">
                        {formatINR(amt)} UPI QR
                      </div>
                      <p className="text-[12px] text-[#64748B] leading-snug">{t.qrScanHint}</p>
                    </div>
                  </div>

                  {/* WhatsApp Preview */}
                  <div className="rounded-[16px] bg-[#F0FDF4] border border-[#BBF7D0] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-bold uppercase text-[#15803D]">
                        {t.waPreviewLabel}
                      </span>
                      <div className="inline-flex rounded-full bg-white p-0.5 border border-[#BBF7D0]">
                        <button
                          type="button"
                          onClick={() => setWaMode("polite")}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            waMode === "polite" ? "bg-[#16A34A] text-white" : "text-[#15803D]"
                          }`}
                        >
                          {t.waPoliteTab}
                        </button>
                        <button
                          type="button"
                          onClick={() => setWaMode("detailed")}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            waMode === "detailed" ? "bg-[#16A34A] text-white" : "text-[#15803D]"
                          }`}
                        >
                          {t.waDetailedTab}
                        </button>
                      </div>
                    </div>
                    <pre className="text-[11.5px] text-[#0F172A] whitespace-pre-wrap font-sans leading-relaxed max-h-20 overflow-y-auto">
                      {msg}
                    </pre>
                  </div>
                </div>

                {/* Actions */}
                <div className="p-3.5 border-t border-[#E2E8F0] bg-white space-y-2 shrink-0">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={parchiBusy}
                      onClick={async () => {
                        setParchiBusy(true);
                        setParchiDoneLabel(null);
                        try {
                          const blob = await generateParchiPng(
                            selectedClient,
                            workerProfile,
                            upiLink,
                            upiId,
                            language,
                            {
                              earnedLabel: t.badgeEarned,
                              partsLabel: t.badgeParts,
                              advanceLabel: t.badgeAdvance,
                              receivedLabel: t.receivedLabel,
                              netPendingLabel: t.netPendingDueLabel,
                              qrHint: t.qrScanHint,
                            }
                          );
                          const outcome = await shareOrDownloadParchiPng(
                            blob,
                            selectedClient.client_name,
                            msg
                          );
                          setParchiDoneLabel(outcome === "shared" ? "✓ Shared!" : "✓ Saved!");
                        } finally {
                          setParchiBusy(false);
                        }
                      }}
                      className="h-11 px-3 rounded-[12px] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[#1D4ED8] font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      <ImageIcon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{parchiDoneLabel || t.shareParchiBtn}</span>
                    </button>

                    <a
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      className="h-11 px-3 rounded-[12px] bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span className="truncate">{t.sendWhatsAppBill}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>

                  {selectedClient.net_pending > 0 && (
                    <div className="flex items-center gap-2">
                      <div className="inline-flex rounded-[10px] bg-[#F1F5F9] p-0.5 border border-[#E2E8F0] shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setPayMode("full");
                            setPayInputAmount(
                              String(Math.max(0, Math.round(selectedClient.net_pending)))
                            );
                          }}
                          className={`px-2 py-1 rounded-[8px] text-[11px] font-bold ${
                            payMode === "full" ? "bg-white text-[#0F172A]" : "text-[#64748B]"
                          }`}
                        >
                          {t.fullPayBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayMode("partial")}
                          className={`px-2 py-1 rounded-[8px] text-[11px] font-bold ${
                            payMode === "partial" ? "bg-white text-[#1D4ED8]" : "text-[#64748B]"
                          }`}
                        >
                          {t.partialPayBtn}
                        </button>
                      </div>

                      {payMode === "partial" && (
                        <input
                          type="number"
                          min={1}
                          max={Math.round(selectedClient.net_pending)}
                          value={payInputAmount}
                          onChange={(e) => setPayInputAmount(e.target.value)}
                          className="w-20 h-9 rounded-[10px] border border-[#1D4ED8] bg-[#EFF6FF]/40 px-2 text-sm font-bold text-[#0F172A] tabular-nums"
                        />
                      )}

                      <button
                        type="button"
                        disabled={
                          markingPaid ||
                          (payMode === "partial" &&
                            ((Number(payInputAmount) || 0) <= 0 ||
                              (Number(payInputAmount) || 0) > selectedClient.net_pending))
                        }
                        onClick={handleMarkPaidClick}
                        className="flex-1 h-10 px-3 rounded-[12px] bg-[#0F172A] hover:bg-[#1E293B] disabled:bg-slate-300 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                          {t.markPaid} (
                          {formatINR(
                            payMode === "partial"
                              ? Math.max(0, Number(payInputAmount) || 0)
                              : selectedClient.net_pending
                          )}
                          )
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
};
