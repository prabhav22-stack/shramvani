import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  MessageCircle,
  Printer,
  ShieldCheck,
  Volume2,
  X,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { ClientDueSummary, DuesResponse, LanguageCode } from "../types";
import { formatINR, formatPayoutMeta, getTradeMeta } from "../utils/format";
import { TradeIcon } from "../utils/tradeIcons";

interface DuesTabProps {
  language: LanguageCode;
  dues: DuesResponse | null;
  activeSettlementCardId: number | null;
  onClearSettlementTrigger: () => void;
  onMarkPaid: (cardId: number, amount: number) => Promise<void>;
  onSpeak: (text: string) => void;
}

/** Deterministic crisp SVG QR-style preview matrix built from the UPI payment string */
const UpiQrSvg: React.FC<{ value: string }> = ({ value }) => {
  const size = 21;
  const cells = useMemo(() => {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
    const drawFinder = (ox: number, oy: number) => {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const border = x === 0 || x === 6 || y === 0 || y === 6;
          const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          grid[oy + y][ox + x] = border || inner;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(size - 7, 0);
    drawFinder(0, size - 7);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const inFinder =
          (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);
        if (inFinder) continue;
        hash ^= (x * 31 + y * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid[y][x] = (hash >>> 0) % 2 === 0;
      }
    }
    return grid;
  }, [value]);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-28 h-28 bg-white p-2 rounded-xl border border-stone-200 shadow-sm shrink-0"
      role="img"
      aria-label="UPI Payment QR Code"
    >
      {cells.map((row, y) =>
        row.map((filled, x) =>
          filled ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#0F1D36" /> : null
        )
      )}
    </svg>
  );
};

export const DuesTab: React.FC<DuesTabProps> = ({
  language,
  dues,
  activeSettlementCardId,
  onClearSettlementTrigger,
  onMarkPaid,
  onSpeak,
}) => {
  const t = TRANSLATIONS[language];
  const [passbookOpen, setPassbookOpen] = useState(true);
  const [selectedClient, setSelectedClient] = useState<ClientDueSummary | null>(null);
  const [markingPaid, setMarkingPaid] = useState(false);

  const openModalWithSpeech = (client: ClientDueSummary) => {
    setSelectedClient(client);
    const speech = `${client.client_name}: ${client.total_days} ${t.perDayUnit} ${formatINR(
      client.total_earnings
    )}, ${t.badgeParts} ${formatINR(client.total_parts)}, ${t.badgeAdvance} ${formatINR(
      client.total_advances
    )}. Net: ${formatINR(client.net_pending)}.`;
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
      "============================================",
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
    const upiLink = `upi://pay?pa=shramvani@upi&pn=ShramVaniWorker&am=${amt}&cu=INR`;
    const msg = [
      `Namaste ${client.client_name},`,
      `ShramVani Hisaab (${client.trade}):`,
      `• Kaam (${client.total_days} din): ${formatINR(client.total_earnings)}`,
      `• Samaan / Parts: +${formatINR(client.total_parts)}`,
      `• Advance / Kharchi: -${formatINR(client.total_advances)}`,
      client.total_payments > 0 ? `• Paid: -${formatINR(client.total_payments)}` : null,
      `*Kul Baaki (Net Due): ${formatINR(amt)}*`,
      ``,
      `UPI se turant pay karein:`,
      upiLink,
    ]
      .filter(Boolean)
      .join("\n");

    const waHref = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    return { amt, upiLink, msg, waHref };
  };

  const handleMarkPaidClick = async () => {
    if (!selectedClient || selectedClient.net_pending <= 0) return;
    setMarkingPaid(true);
    try {
      await onMarkPaid(selectedClient.card_id, selectedClient.net_pending);
      onSpeak(`${selectedClient.client_name}: ${formatINR(selectedClient.net_pending)} ${t.badgePaid}.`);
      setSelectedClient(null);
    } finally {
      setMarkingPaid(false);
    }
  };

  const pb = dues?.income_passbook;

  return (
    <div className="space-y-4">
      {/* 1. Printable Formal Statement (Hidden on Screen, Shown on A4 Print) */}
      {pb && dues && (
        <div className="hidden print-only-sheet p-6 bg-white text-slate-900 border border-slate-300 rounded-xl">
          <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-4">
            <div>
              <h1 className="text-2xl font-extrabold">ShramVani — Verified Income Statement</h1>
              <p className="text-xs text-slate-600">Digital Work & Wage Ledger • {pb.month_label}</p>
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
        </div>
      )}

      {/* 2. ShramVani Verified Income Passbook (Top Collapsible Metallic Hero Card) */}
      {pb && (
        <section className="rounded-2xl bg-gradient-to-br from-[#0F1D36] via-[#172E54] to-[#0E2447] text-white p-4 shadow-lg border border-white/10 relative overflow-hidden no-print">
          {/* Decorative Corner Rings */}
          <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full border border-white/10 pointer-events-none" />
          <div className="absolute -right-2 -top-2 w-16 h-16 rounded-full border border-amber-400/20 pointer-events-none" />

          <button
            type="button"
            onClick={() => setPassbookOpen((v) => !v)}
            className="w-full flex items-center justify-between text-left relative"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center text-amber-300 shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-extrabold truncate">{t.incomePassbookTitle}</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold">
                    <ShieldCheck className="w-3 h-3" />
                    {t.verifiedLabel}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">{pb.month_label}</div>
              </div>
            </div>
            {passbookOpen ? (
              <ChevronUp className="w-4 h-4 text-slate-300 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-300 shrink-0" />
            )}
          </button>

          {passbookOpen && (
            <div className="mt-3.5 pt-3.5 border-t border-white/10 space-y-3 relative">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <div className="text-[11px] text-slate-300">{t.amountHintEarned}</div>
                  <div className="text-3xl font-extrabold text-emerald-300 tabular-nums mt-0.5">
                    {formatINR(pb.total_confirmed_earnings)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="bg-white/10 rounded-xl px-3 py-2 text-center">
                    <div className="text-[10px] text-slate-300">Jobs</div>
                    <div className="text-sm font-extrabold text-white tabular-nums">
                      {pb.total_verified_jobs}
                    </div>
                  </div>
                  <div className="bg-white/10 rounded-xl px-3 py-2 text-center">
                    <div className="text-[10px] text-slate-300">Clients</div>
                    <div className="text-sm font-extrabold text-amber-300 tabular-nums">
                      {pb.active_clients}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPassbook}
                  className="flex-1 h-10 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.downloadReceipt}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-10 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t.printPassbook}</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3. Client Pending Dues List */}
      <section className="no-print">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2.5">
          {t.pendingDuesHeading}
        </h2>

        <div className="space-y-3">
          {dues?.clients.map((client) => {
            const settled = client.net_pending <= 0;
            const tradeMeta = getTradeMeta(client.trade, language);
            const payoutText = formatPayoutMeta(client.payout_cycle, client.leave_rule, language);

            return (
              <div
                key={client.card_id}
                className="rounded-2xl bg-white border border-stone-200/90 p-4 shadow-[0_2px_10px_rgba(15,23,42,0.05)] space-y-3"
              >
                {/* Top row: Trade Icon Circle + Name + Giant Pending Balance */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${tradeMeta.iconBg} ${tradeMeta.iconText}`}
                    >
                      <TradeIcon iconKey={tradeMeta.iconKey} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold text-base text-slate-900 truncate">
                        {client.client_name}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {tradeMeta.label} • {formatINR(client.daily_rate)}/{t.perDayUnit} •{" "}
                        {payoutText}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        settled
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {settled ? t.settledLabel : t.badgePending}
                    </span>
                    <div
                      className={`text-2xl font-extrabold tabular-nums mt-0.5 ${
                        settled ? "text-emerald-600" : "text-slate-900"
                      }`}
                    >
                      {formatINR(client.net_pending)}
                    </div>
                  </div>
                </div>

                {/* Middle row: 3-column mini math grid */}
                <div className="bg-stone-50 rounded-xl p-2.5 grid grid-cols-3 text-center divide-x divide-stone-200 text-xs">
                  <div className="px-1">
                    <div className="text-[10px] font-semibold text-slate-500">
                      {t.badgeEarned} ({client.total_days}d)
                    </div>
                    <div className="font-extrabold text-[#047857] tabular-nums mt-0.5">
                      +{formatINR(client.total_earnings)}
                    </div>
                  </div>
                  <div className="px-1">
                    <div className="text-[10px] font-semibold text-slate-500">{t.badgeParts}</div>
                    <div className="font-extrabold text-[#1D4ED8] tabular-nums mt-0.5">
                      +{formatINR(client.total_parts)}
                    </div>
                  </div>
                  <div className="px-1">
                    <div className="text-[10px] font-semibold text-slate-500">
                      {t.badgeAdvance}
                    </div>
                    <div className="font-extrabold text-[#BE123C] tabular-nums mt-0.5">
                      -{formatINR(client.total_advances)}
                    </div>
                  </div>
                </div>

                {/* Bottom row: Full-width tactile action button */}
                <button
                  type="button"
                  onClick={() => openModalWithSpeech(client)}
                  className={`w-full h-[46px] px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-colors ${
                    settled
                      ? "bg-stone-100 hover:bg-stone-200 text-slate-700"
                      : "bg-slate-900 hover:bg-slate-800 text-white shadow-sm"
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

      {/* 4. Itemized Settlement & WhatsApp UPI Bill Bottom Sheet Modal (Inside Mobile Frame) */}
      {selectedClient &&
        (() => {
          const { amt, upiLink, msg, waHref } = buildWhatsAppData(selectedClient);
          const tradeMeta = getTradeMeta(selectedClient.trade, language);

          return (
            <div className="absolute inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-end justify-center p-2 no-print">
              <div className="w-full bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden max-h-[90%] flex flex-col animate-slideUp">
                {/* Receipt Header */}
                <div className="bg-gradient-to-r from-[#0F1D36] to-[#1B3158] text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-base truncate">
                        {selectedClient.client_name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold text-amber-200">
                        {tradeMeta.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      Itemized Settlement & UPI Bill
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openModalWithSpeech(selectedClient)}
                      className="px-2.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-amber-300 text-xs font-bold flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{t.listenAloud}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedClient(null)}
                      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-slate-200"
                      aria-label="Close modal"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Scrollable Body */}
                <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
                  {/* Itemized Breakdown Receipt */}
                  <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3.5 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        {t.badgeEarned} ({selectedClient.total_days} {t.perDayUnit} @{" "}
                        {formatINR(selectedClient.daily_rate)})
                      </span>
                      <span className="font-extrabold text-[#047857] tabular-nums">
                        +{formatINR(selectedClient.total_earnings)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">{t.badgeParts}</span>
                      <span className="font-extrabold text-[#1D4ED8] tabular-nums">
                        +{formatINR(selectedClient.total_parts)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">{t.badgeAdvance}</span>
                      <span className="font-extrabold text-[#BE123C] tabular-nums">
                        -{formatINR(selectedClient.total_advances)}
                      </span>
                    </div>
                    {selectedClient.total_payments > 0 && (
                      <div className="flex justify-between">
                        <span className="text-slate-600">{t.receivedLabel}</span>
                        <span className="font-extrabold text-teal-700 tabular-nums">
                          -{formatINR(selectedClient.total_payments)}
                        </span>
                      </div>
                    )}
                    <div className="pt-2.5 border-t border-dashed border-stone-300 flex justify-between items-center">
                      <span className="text-sm font-extrabold text-slate-900">
                        {t.badgePending}
                      </span>
                      <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                        {formatINR(selectedClient.net_pending)}
                      </span>
                    </div>
                  </div>

                  {/* UPI Payment QR Card */}
                  <div className="rounded-2xl bg-white border border-slate-200 p-3 flex items-center gap-3 shadow-sm">
                    <UpiQrSvg value={upiLink} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-bold">
                        shramvani@upi
                      </span>
                      <div className="text-xs font-bold text-slate-900">
                        Scan & Pay {formatINR(amt)}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        GPay / PhonePe / Paytm / any UPI app
                      </p>
                    </div>
                  </div>

                  {/* WhatsApp Bubble Preview */}
                  <div className="rounded-2xl bg-[#E7FFDB] border border-[#C6F0B3] p-3">
                    <div className="text-[10px] font-extrabold uppercase text-emerald-800 mb-1">
                      WhatsApp Preview
                    </div>
                    <pre className="text-[11px] text-slate-800 whitespace-pre-wrap font-sans leading-relaxed max-h-28 overflow-y-auto">
                      {msg}
                    </pre>
                  </div>
                </div>

                {/* Sticky Actions */}
                <div className="p-3.5 border-t border-stone-200 bg-white space-y-2 shrink-0">
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full h-12 px-4 rounded-xl bg-[#25D366] hover:bg-[#1FB857] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>
                      {t.sendWhatsAppBill} ({formatINR(amt)})
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  {selectedClient.net_pending > 0 && (
                    <button
                      type="button"
                      disabled={markingPaid}
                      onClick={handleMarkPaidClick}
                      className="w-full h-12 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-stone-300 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {t.markPaid} ({formatINR(selectedClient.net_pending)})
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
};
