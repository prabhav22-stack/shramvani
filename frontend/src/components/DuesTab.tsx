import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Image as ImageIcon,
  MessageCircle,
  Pencil,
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
  formatPayoutMeta,
  getTradeMeta,
  getWeekdayShorts,
} from "../utils/format";
import { generateParchiPng, shareOrDownloadParchiPng } from "../utils/parchi";
import { TradeIcon } from "../utils/tradeIcons";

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

/** Genuinely scannable UPI QR Code rendered via qrcode library */
const ScannableUpiQr: React.FC<{ value: string }> = ({ value }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: 160,
      margin: 1,
      color: { dark: "#0E3A35", light: "#FFFFFF" },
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
      <div className="w-24 h-24 rounded-xl border border-[#EAE3D7] bg-white flex items-center justify-center text-[10px] text-[#78716C] shrink-0">
        QR...
      </div>
    );
  }

  return (
    <img
      src={qrDataUrl}
      alt="Scannable UPI Payment QR Code"
      className="w-24 h-24 rounded-xl border border-[#EAE3D7] bg-white p-1 shadow-sm shrink-0"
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
  const [passbookOpen, setPassbookOpen] = useState(true);
  const [selectedClient, setSelectedClient] = useState<ClientDueSummary | null>(null);
  const [waMode, setWaMode] = useState<"polite" | "detailed">("detailed");
  const [payMode, setPayMode] = useState<"full" | "partial">("full");
  const [payInputAmount, setPayInputAmount] = useState<string>("");
  const [markingPaid, setMarkingPaid] = useState(false);
  const [editingUpi, setEditingUpi] = useState(false);
  const [upiNameDraft, setUpiNameDraft] = useState(workerProfile.name);
  const [upiIdDraft, setUpiIdDraft] = useState(workerProfile.upiId);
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
    }
  }, [selectedClient]);

  const totalVerifiedDays = useMemo(() => {
    if (!dues) return 0;
    return Math.round(dues.clients.reduce((sum, c) => sum + c.total_days, 0) * 10) / 10;
  }, [dues]);

  const openModalWithSpeech = (client: ClientDueSummary) => {
    setSelectedClient(client);
    const speech =
      language === "hi"
        ? `${client.client_name} का हिसाब: ${client.total_days} दिन काम के ${Math.round(
            client.total_earnings
          )} रुपये, सामान ${Math.round(client.total_parts)} रुपये, खर्ची ${Math.round(
            client.total_advances
          )} रुपये घटाकर कुल ${Math.round(client.net_pending)} रुपये बाकी हैं।`
        : `${client.client_name}: ${client.total_days} ${t.perDayUnit} ${formatINR(
            client.total_earnings
          )}, ${t.badgeParts} ${formatINR(client.total_parts)}, ${t.badgeAdvance} ${formatINR(
            client.total_advances
          )}. ${t.netPendingDueLabel}: ${formatINR(client.net_pending)}.`;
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
      `Trade             : ${workerProfile.trade || "Multi-Trade Karigar"}`,
      `UPI ID            : ${workerProfile.upiId || "shramvani@upi"}`,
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
    const upiId = (workerProfile.upiId || "shramvani@upi").trim();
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
      onSpeak(`${selectedClient.client_name}: ${formatINR(payAmt)} ${t.badgePaid}.`);
      setSelectedClient(null);
    } finally {
      setMarkingPaid(false);
    }
  };

  const pb = dues?.income_passbook;
  const weekdays = useMemo(() => getWeekdayShorts(language), [language]);

  return (
    <div className="space-y-3.5">
      {/* Phase 6: Lightweight Worker UPI Setup Header Pill + Inline Editor */}
      <div className="rounded-[14px] bg-white border border-[#E2E8F0] px-3 py-2 shadow-[0_2px_8px_rgba(15,23,42,0.03)] no-print">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10.5px] font-bold shrink-0">
              UPI
            </span>
            <span className="text-xs font-semibold text-[#0F172A] truncate">
              {workerProfile.upiId?.trim() || t.upiIdSetupLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setEditingUpi((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F1F5F9] hover:bg-[#EFF6FF] text-[#1D4ED8] text-[11px] font-bold shrink-0 transition-colors"
          >
            <Pencil className="w-3 h-3" />
            <span>{t.edit}</span>
          </button>
        </div>

        {editingUpi && (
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
              setEditingUpi(false);
            }}
            className="mt-2.5 pt-2.5 border-t border-[#E2E8F0] space-y-2 animate-slideUp"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={upiNameDraft}
                onChange={(e) => setUpiNameDraft(e.target.value)}
                placeholder={t.profileNameLabel}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A]"
              />
              <input
                type="text"
                value={upiIdDraft}
                onChange={(e) => setUpiIdDraft(e.target.value)}
                placeholder="e.g. rajesh@upi"
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingUpi(false)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#64748B]"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded-lg bg-[#1D4ED8] text-white text-xs font-bold"
              >
                {t.profileSaveBtn}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 1. Printable Formal Income Statement */}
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

          <div className="grid grid-cols-3 gap-4 mb-5 text-sm">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="text-xs text-slate-500">Confirmed Earnings</div>
              <div className="text-lg font-bold tabular-nums">
                {formatINR(pb.total_confirmed_earnings)}
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="text-xs text-slate-500">Verified Jobs</div>
              <div className="text-lg font-bold tabular-nums">{pb.total_verified_jobs}</div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="text-xs text-slate-500">Active Clients</div>
              <div className="text-lg font-bold tabular-nums">{pb.active_clients}</div>
            </div>
          </div>

          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-300 text-slate-600">
                <th className="py-2">Client</th>
                <th className="py-2">Trade</th>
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
                  <td className="py-2">{c.trade}</td>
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

          <div className="mt-5 pt-3 border-t-2 border-slate-900 flex items-center justify-between text-xs font-bold text-slate-700">
            <span>{t.loanKycFooter}</span>
            <span>
              {totalVerifiedDays} {t.perDayUnit} • {pb.active_clients} {t.clientsLabel} •{" "}
              {formatINR(pb.total_confirmed_earnings)}
            </span>
          </div>
        </div>
      )}

      {/* 2. Personalized Trust & Clarity Verified Income Passbook */}
      {pb && (
        <section className="rounded-[16px] bg-white text-[#0F172A] p-4 shadow-[0_12px_28px_-4px_rgba(15,23,42,0.08)] border border-[#E2E8F0] relative overflow-hidden no-print">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1D4ED8] via-[#0D9488] to-[#16A34A]" />

          <button
            type="button"
            onClick={() => setPassbookOpen((v) => !v)}
            className="w-full flex items-center justify-between text-left relative pt-0.5"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#1D4ED8] shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-[#0F172A] truncate">
                    {t.incomePassbookTitle}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] text-[10px] font-bold">
                    <ShieldCheck className="w-3 h-3" />
                    {t.verifiedLabel}
                  </span>
                </div>
                <div className="text-[11px] text-[#64748B] mt-0.5 truncate">
                  {workerProfile.name ? `${workerProfile.name} • ` : ""}
                  ID: SV-2026-IN • {pb.month_label}
                </div>
              </div>
            </div>
            {passbookOpen ? (
              <ChevronUp className="w-4 h-4 text-[#64748B] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#64748B] shrink-0" />
            )}
          </button>

          {passbookOpen && (
            <div className="mt-3 pt-3 border-t border-[#E2E8F0] space-y-3 relative">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium text-[#64748B]">{t.amountHintEarned}</div>
                  <div className="text-3xl font-extrabold text-[#16A34A] tabular-nums whitespace-nowrap mt-0.5">
                    {formatINR(pb.total_confirmed_earnings)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="bg-[#F8FAFC] rounded-xl px-3 py-1.5 text-center border border-[#E2E8F0]">
                    <div className="text-[10px] text-[#64748B]">{t.jobsLabel}</div>
                    <div className="text-sm font-bold text-[#0F172A] tabular-nums">
                      {pb.total_verified_jobs}
                    </div>
                  </div>
                  <div className="bg-[#F8FAFC] rounded-xl px-3 py-1.5 text-center border border-[#E2E8F0]">
                    <div className="text-[10px] text-[#64748B]">{t.clientsLabel}</div>
                    <div className="text-sm font-bold text-[#1D4ED8] tabular-nums">
                      {pb.active_clients}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPassbook}
                  className="flex-1 h-10 px-3 rounded-[12px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.downloadReceipt}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-10 px-3.5 rounded-[12px] bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] text-[#0F172A] font-bold text-xs flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t.printPassbook}</span>
                </button>
              </div>

              {/* Verified Informal Income Proof / Micro-Loan KYC Readiness Footer */}
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 flex items-start gap-2 text-[11px] text-[#475569]">
                <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <div className="leading-snug">
                  <div className="font-bold text-[#0F172A]">{t.loanKycFooter}</div>
                  <div className="text-[10.5px] text-[#64748B] mt-0.5 tabular-nums">
                    {totalVerifiedDays} {t.perDayUnit} • {pb.active_clients} {t.clientsLabel} •{" "}
                    <strong className="text-[#16A34A] whitespace-nowrap">
                      {formatINR(pb.total_confirmed_earnings)}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3. Client Pending Dues List */}
      <section className="no-print">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
          {t.pendingDuesHeading}
        </h2>

        <div className="space-y-2.5">
          {dues?.clients.map((client) => {
            const settled = client.net_pending <= 0;
            const tradeMeta = getTradeMeta(client.trade, language);
            const payoutText = formatPayoutMeta(client.payout_cycle, client.leave_rule, language);

            return (
              <div
                key={client.card_id}
                className="rounded-[16px] bg-white border border-[#E2E8F0] p-3.5 shadow-[0_4px_14px_rgba(15,23,42,0.04)] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tradeMeta.iconBg} ${tradeMeta.iconText}`}
                    >
                      <TradeIcon iconKey={tradeMeta.iconKey} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-[15px] text-[#0F172A] truncate">
                        {client.client_name}
                      </div>
                      <div className="text-xs text-[#64748B] truncate">
                        {tradeMeta.label} • <span className="whitespace-nowrap">{formatINR(client.daily_rate)}/{t.perDayUnit}</span> • {payoutText}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 flex items-start gap-2">
                    <div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          settled
                            ? "bg-[#F0FDF4] text-[#16A34A]"
                            : "bg-[#FFFBEB] text-[#D97706]"
                        }`}
                      >
                        {settled ? t.settledLabel : t.badgePending}
                      </span>
                      <div
                        className={`text-xl font-extrabold tabular-nums whitespace-nowrap mt-0.5 ${
                          settled ? "text-[#16A34A]" : "text-[#D97706]"
                        }`}
                      >
                        {formatINR(client.net_pending)}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Listen: ${client.client_name}`}
                      onClick={() => {
                        const msg =
                          language === "hi"
                            ? `${client.client_name}: कुल बाकी ${Math.round(client.net_pending)} रुपये।`
                            : language === "en"
                            ? `${client.client_name}: ${Math.round(client.net_pending)} rupees pending.`
                            : `${client.client_name} का कुल ${Math.round(client.net_pending)} रुपये बाकी है।`;
                        onSpeak(msg);
                      }}
                      className="w-8 h-8 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2 grid grid-cols-3 text-center divide-x divide-[#E2E8F0] text-xs">
                  <div className="px-1">
                    <div className="text-[10px] font-semibold text-[#64748B]">
                      {t.badgeEarned} ({client.total_days} {t.perDayUnit})
                    </div>
                    <div className="font-bold text-[#16A34A] tabular-nums whitespace-nowrap mt-0.5">
                      +{formatINR(client.total_earnings)}
                    </div>
                  </div>
                  <div className="px-1">
                    <div className="text-[10px] font-semibold text-[#64748B]">{t.badgeParts}</div>
                    <div className="font-bold text-[#1D4ED8] tabular-nums whitespace-nowrap mt-0.5">
                      +{formatINR(client.total_parts)}
                    </div>
                  </div>
                  <div className="px-1">
                    <div className="text-[10px] font-semibold text-[#64748B]">
                      {t.badgeAdvance}
                    </div>
                    <div className="font-bold text-[#DC2626] tabular-nums whitespace-nowrap mt-0.5">
                      -{formatINR(client.total_advances)}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openModalWithSpeech(client)}
                  className={`w-full h-11 px-4 rounded-[12px] font-bold text-xs flex items-center justify-center gap-2 transition-colors ${
                    settled
                      ? "bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] border border-[#E2E8F0]"
                      : "bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-sm"
                  }`}
                >
                  <span>{t.viewBillAction}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Paper-Receipt Settlement Modal with Scannable QR & Attendance Strip */}
      {selectedClient &&
        (() => {
          const { amt, upiId, upiLink, msg, waHref } = buildWhatsAppData(selectedClient);
          const tradeMeta = getTradeMeta(selectedClient.trade, language);
          const filledDays = Math.min(7, Math.ceil(selectedClient.total_days));
          const hasHalf = selectedClient.total_days % 1 >= 0.4;

          return (
            <div className="absolute inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-[2px] flex items-end justify-center p-2 no-print">
              <div className="w-full bg-[#F8FAFC] rounded-[24px] shadow-2xl border border-[#E2E8F0] overflow-hidden max-h-[92%] flex flex-col animate-slideUp">
                {/* Header */}
                <div className="bg-white text-[#0F172A] px-4 py-3 flex items-center justify-between gap-2 shrink-0 border-b border-[#E2E8F0]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-base truncate">
                        {selectedClient.client_name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[10px] font-bold text-[#1D4ED8]">
                        {tradeMeta.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">{t.receiptSubtitle}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openModalWithSpeech(selectedClient)}
                      className="px-2.5 py-1.5 rounded-full bg-[#F0FDFA] hover:bg-[#CCFBF1] border border-[#99F6E4] text-[#0D9488] text-xs font-bold flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{t.listenAloud}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedClient(null)}
                      className="p-2 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569]"
                      aria-label="Close modal"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Body */}
                <div className="p-3.5 space-y-2.5 overflow-y-auto flex-1">
                  {/* Mini Client Attendance Dot Strip */}
                  <div className="rounded-xl bg-white border border-[#EAE3D7] px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold text-[#57534E] uppercase">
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
                                  ? "text-[#0D7A52]"
                                  : isHalf
                                  ? "text-[#D99B26]"
                                  : "text-[#D6D3CD]"
                              }`}
                            >
                              {isFull ? "●" : isHalf ? "◐" : "○"}
                            </span>
                            <span className="text-[9px] font-semibold text-[#78716C]">
                              {dayName}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Itemized Breakdown */}
                  <div className="rounded-2xl bg-white border border-[#EAE3D7] p-3.5 space-y-2 text-xs shadow-sm">
                    <div className="flex justify-between">
                      <span className="text-[#57534E]">
                        {t.badgeEarned} ({selectedClient.total_days} {t.perDayUnit} @{" "}
                        {formatINR(selectedClient.daily_rate)})
                      </span>
                      <span className="font-extrabold text-[#0D7A52] tabular-nums">
                        +{formatINR(selectedClient.total_earnings)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#57534E]">{t.badgeParts}</span>
                      <span className="font-extrabold text-[#2447A8] tabular-nums">
                        +{formatINR(selectedClient.total_parts)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#57534E]">{t.badgeAdvance}</span>
                      <span className="font-extrabold text-[#B91C3C] tabular-nums">
                        -{formatINR(selectedClient.total_advances)}
                      </span>
                    </div>
                    {selectedClient.total_payments > 0 && (
                      <div className="flex justify-between">
                        <span className="text-[#57534E]">{t.receivedLabel}</span>
                        <span className="font-extrabold text-[#0F766E] tabular-nums">
                          -{formatINR(selectedClient.total_payments)}
                        </span>
                      </div>
                    )}
                    <div className="pt-2 border-t-2 border-dashed border-[#DFD5C5] flex justify-between items-center">
                      <span className="text-sm font-extrabold text-[#1C1917]">
                        {t.netPendingDueLabel}
                      </span>
                      <span className="text-xl font-extrabold text-[#1C1917] tabular-nums">
                        {formatINR(selectedClient.net_pending)}
                      </span>
                    </div>
                  </div>

                  {/* Real Scannable UPI QR Card */}
                  <div className="rounded-2xl bg-white border border-[#EAE3D7] p-3 flex items-center gap-3 shadow-sm">
                    <ScannableUpiQr value={upiLink} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#EEF2FC] border border-[#C7D5F7] text-[#2447A8] text-[11px] font-bold truncate max-w-full">
                        {upiId}
                      </span>
                      <div className="text-xs font-extrabold text-[#1C1917]">
                        {formatINR(amt)} UPI QR
                      </div>
                      <p className="text-[11px] text-[#78716C] leading-snug">{t.qrScanHint}</p>
                    </div>
                  </div>

                  {/* Polite vs Detailed WhatsApp Preview */}
                  <div className="rounded-2xl bg-[#E7FFDB] border border-[#C6F0B3] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold uppercase text-[#0D7A52]">
                        {t.waPreviewLabel}
                      </span>
                      <div className="inline-flex rounded-full bg-white/80 p-0.5 border border-[#C6F0B3]">
                        <button
                          type="button"
                          onClick={() => setWaMode("polite")}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                            waMode === "polite"
                              ? "bg-[#0D7A52] text-white"
                              : "text-[#0D7A52]"
                          }`}
                        >
                          {t.waPoliteTab}
                        </button>
                        <button
                          type="button"
                          onClick={() => setWaMode("detailed")}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                            waMode === "detailed"
                              ? "bg-[#0D7A52] text-white"
                              : "text-[#0D7A52]"
                          }`}
                        >
                          {t.waDetailedTab}
                        </button>
                      </div>
                    </div>
                    <pre className="text-[11px] text-[#1C1917] whitespace-pre-wrap font-sans leading-relaxed max-h-24 overflow-y-auto">
                      {msg}
                    </pre>
                  </div>
                </div>

                {/* Sticky Actions (Parchi PNG + WhatsApp + Full/Partial Settlement) */}
                <div className="p-3 border-t border-[#E2E8F0] bg-white space-y-2 shrink-0">
                  <div className="grid grid-cols-1 gap-1.5">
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
                          setParchiDoneLabel(outcome === "shared" ? "✓ Shared!" : "✓ Parchi PNG Saved!");
                        } finally {
                          setParchiBusy(false);
                        }
                      }}
                      className="w-full h-10 px-4 rounded-[12px] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[#1D4ED8] font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                    >
                      <ImageIcon className="w-4 h-4" />
                      <span>{parchiDoneLabel || t.shareParchiBtn}</span>
                    </button>

                    <a
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full h-11 px-4 rounded-[12px] bg-[#25D366] hover:bg-[#1FB857] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>
                        {t.sendWhatsAppBill} (
                        <span className="whitespace-nowrap">{formatINR(amt)}</span>)
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  {selectedClient.net_pending > 0 && (
                    <div className="space-y-1.5 pt-0.5">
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
                            className={`px-2.5 py-1 rounded-[8px] text-[11px] font-bold transition-colors ${
                              payMode === "full"
                                ? "bg-white text-[#0F172A] shadow-sm"
                                : "text-[#64748B]"
                            }`}
                          >
                            {t.fullPayBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPayMode("partial")}
                            className={`px-2.5 py-1 rounded-[8px] text-[11px] font-bold transition-colors ${
                              payMode === "partial"
                                ? "bg-white text-[#1D4ED8] shadow-sm"
                                : "text-[#64748B]"
                            }`}
                          >
                            {t.partialPayBtn}
                          </button>
                        </div>

                        {payMode === "partial" && (
                          <div className="flex-1 flex items-center gap-1 rounded-[10px] border border-[#1D4ED8] bg-[#EFF6FF]/40 px-2.5 h-8">
                            <span className="text-xs font-bold text-[#1D4ED8]">₹</span>
                            <input
                              type="number"
                              min={1}
                              max={Math.round(selectedClient.net_pending)}
                              value={payInputAmount}
                              onChange={(e) => setPayInputAmount(e.target.value)}
                              className="w-full text-sm font-bold text-[#0F172A] bg-transparent focus:outline-none tabular-nums"
                            />
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={
                          markingPaid ||
                          (payMode === "partial" &&
                            ((Number(payInputAmount) || 0) <= 0 ||
                              (Number(payInputAmount) || 0) > selectedClient.net_pending))
                        }
                        onClick={handleMarkPaidClick}
                        className="w-full h-11 px-4 rounded-[12px] bg-[#16A34A] hover:bg-[#15803D] disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {t.markPaid} (
                          <span className="whitespace-nowrap">
                            {formatINR(
                              payMode === "partial"
                                ? Math.max(0, Number(payInputAmount) || 0)
                                : selectedClient.net_pending
                            )}
                          </span>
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
