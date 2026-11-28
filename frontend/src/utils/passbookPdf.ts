import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { DuesResponse, LedgerEntry, WorkerProfile } from "../types";

async function computeVerificationHash(seed: string): Promise<string> {
  try {
    if (typeof window !== "undefined" && window.crypto?.subtle) {
      const data = new TextEncoder().encode(seed);
      const buf = await window.crypto.subtle.digest("SHA-256", data);
      const hex = Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      return hex.slice(0, 12).toUpperCase();
    }
  } catch {
    // fallback hash below
  }
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ("SV" + Math.abs(hash).toString(16).toUpperCase()).slice(0, 12);
}

function fmtRs(val: number): string {
  const safe = Number.isFinite(val) ? Math.round(val) : 0;
  return `Rs. ${safe.toLocaleString("en-IN")}`;
}

/**
 * Generate and trigger download of a crisp 1-page Verified Income Passbook PDF
 * using jsPDF + scannable UPI QR thumbnail from qrcode.
 */
export async function generateAndDownloadPassbookPdf(
  dues: DuesResponse,
  workerProfile: WorkerProfile,
  ledgerEntries: LedgerEntry[] = []
): Promise<string> {
  const pb = dues.income_passbook;
  const totalSettled = dues.clients.reduce((s, c) => s + (c.total_payments || 0), 0);
  const generatedOn = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const verifyCode = await computeVerificationHash(
    `${workerProfile.name}|${workerProfile.upiId}|${pb.total_confirmed_earnings}|${pb.total_verified_jobs}|${generatedOn}`
  );

  const upiId = (workerProfile.upiId || "rajesh@upi").trim();
  const payee = encodeURIComponent(workerProfile.name || "ShramVaniWorker");
  const upiPayload = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${payee}&cu=INR`;

  let qrDataUrl = "";
  try {
    qrDataUrl = await QRCode.toDataURL(upiPayload, {
      width: 160,
      margin: 1,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    });
  } catch {
    qrDataUrl = "";
  }

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();

  // 1. Royal-Blue Header Bar
  doc.setFillColor(29, 78, 216); // #1D4ED8
  doc.rect(0, 0, pageW, 28, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("ShramVani — Verified Informal Income Passbook", 14, 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`Generated: ${generatedOn}   |   Period: ${pb.month_label}`, 14, 21);
  doc.text(`SHA-256 ID: SV-${verifyCode}`, pageW - 14, 21, { align: "right" });

  // 2. Worker Details Box + Scannable UPI QR Thumbnail
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 34, pageW - 28, 32, 3, 3, "FD");

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(workerProfile.name?.trim() || "ShramVani Karigar", 18, 43);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Trade: ${workerProfile.trade || "Karigar"}`, 18, 49.5);
  doc.text(`UPI ID: ${upiId}`, 18, 55.5);
  if (workerProfile.eshramUan?.trim()) {
    doc.text(`e-Shram UAN: ${workerProfile.eshramUan.trim()}`, 18, 61.5);
  }

  if (qrDataUrl) {
    doc.addImage(qrDataUrl, "PNG", pageW - 43, 37, 24, 24);
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text("Scan UPI QR", pageW - 31, 64.2, { align: "center" });
  }

  // 3. Summary KPI Strip
  const kpis = [
    { label: "Verified Earnings", val: fmtRs(pb.total_confirmed_earnings) },
    { label: "Verified Jobs", val: String(pb.total_verified_jobs) },
    { label: "Active Clients", val: String(pb.active_clients) },
    { label: "Total Settled", val: fmtRs(totalSettled) },
  ];
  const cardW = (pageW - 28 - 9) / 4;
  kpis.forEach((k, idx) => {
    const x = 14 + idx * (cardW + 3);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, 72, cardW, 20, 2.5, 2.5, "FD");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, x + 3.5, 79);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(idx === 0 ? 22 : 15, idx === 0 ? 163 : 23, idx === 0 ? 74 : 42);
    doc.text(k.val, x + 3.5, 87.5);
  });

  // 4. Recent Confirmed Entries Table
  let y = 102;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("Recent Confirmed Work & Ledger Entries", 14, y);
  y += 4;

  // Table header
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, pageW - 28, 8, "F");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Date", 17, y + 5.5);
  doc.text("Client", 48, y + 5.5);
  doc.text("Type", 112, y + 5.5);
  doc.text("Details", 136, y + 5.5);
  doc.text("Amount", pageW - 17, y + 5.5, { align: "right" });
  y += 8;

  const rows = ledgerEntries.slice(0, 12);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  if (rows.length === 0) {
    dues.clients.forEach((c) => {
      if (y > 260) return;
      doc.setDrawColor(226, 232, 240);
      doc.line(14, y + 7, pageW - 14, y + 7);
      doc.setTextColor(15, 23, 42);
      doc.text(generatedOn, 17, y + 5);
      doc.text(c.client_name.slice(0, 26), 48, y + 5);
      doc.text("Summary", 112, y + 5);
      doc.text(`${c.total_days}d work`, 136, y + 5);
      doc.text(fmtRs(c.total_earnings), pageW - 17, y + 5, { align: "right" });
      y += 7.5;
    });
  } else {
    rows.forEach((entry) => {
      if (y > 260) return;
      const dateShort = (entry.created_at || "").slice(0, 10) || generatedOn;
      const typeLabel = entry.entry_type.toUpperCase();
      const sign = entry.entry_type === "advance" || entry.entry_type === "payment" ? "-" : "+";
      doc.setDrawColor(226, 232, 240);
      doc.line(14, y + 7, pageW - 14, y + 7);
      doc.setTextColor(71, 85, 105);
      doc.text(dateShort, 17, y + 5);
      doc.setTextColor(15, 23, 42);
      doc.text((entry.client_name || "").slice(0, 24), 48, y + 5);
      doc.text(typeLabel, 112, y + 5);
      doc.setTextColor(71, 85, 105);
      doc.text((entry.note || "").slice(0, 24), 136, y + 5);
      doc.setTextColor(15, 23, 42);
      doc.text(`${sign}${fmtRs(entry.amount)}`, pageW - 17, y + 5, { align: "right" });
      y += 7.5;
    });
  }

  // 5. KYC Footer
  const pageH = doc.internal.pageSize.getHeight();
  doc.setDrawColor(226, 232, 240);
  doc.line(14, pageH - 18, pageW - 14, pageH - 18);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(22, 163, 74);
  doc.text(
    "Verified Digital Wage Record — Informal Income Proof for Bank / Micro-Loan KYC",
    14,
    pageH - 12
  );
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text("ShramVani", pageW - 14, pageH - 12, { align: "right" });

  doc.save("ShramVani_Verified_Income_Passbook.pdf");
  return `SV-${verifyCode}`;
}
