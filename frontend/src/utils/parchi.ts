import QRCode from "qrcode";
import { ClientDueSummary, LanguageCode, WorkerProfile } from "../types";
import { formatINR } from "./format";

interface ParchiLabels {
  earnedLabel: string;
  partsLabel: string;
  advanceLabel: string;
  receivedLabel: string;
  netPendingLabel: string;
  qrHint: string;
}

/**
 * Render an offline, high-contrast digital Parchi (bill receipt) PNG onto an offscreen canvas
 * with itemized wages/parts/advances, Net Pending INR box, and scannable UPI QR code.
 */
export async function generateParchiPng(
  client: ClientDueSummary,
  workerProfile: WorkerProfile,
  upiLink: string,
  upiId: string,
  language: LanguageCode,
  labels: ParchiLabels
): Promise<Blob> {
  const width = 640;
  const height = 880;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  // White paper background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  // Royal Blue top accent strip
  ctx.fillStyle = "#1D4ED8";
  ctx.fillRect(0, 0, width, 16);

  // Header
  ctx.fillStyle = "#0F172A";
  ctx.font = "800 30px 'Plus Jakarta Sans', Inter, sans-serif";
  ctx.fillText("ShramVani", 40, 74);

  ctx.fillStyle = "#1D4ED8";
  ctx.font = "700 14px Inter, sans-serif";
  ctx.fillText("DIGITAL PARCHI • WORK & WAGE BILL", 40, 100);

  const dateText = new Date().toLocaleDateString(
    language === "hi" ? "hi-IN" : "en-IN",
    { day: "numeric", month: "short", year: "numeric" }
  );
  ctx.fillStyle = "#64748B";
  ctx.font = "600 14px Inter, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(dateText, width - 40, 74);
  ctx.textAlign = "left";

  // Hairline divider
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 124);
  ctx.lineTo(width - 40, 124);
  ctx.stroke();

  // Worker & Client metadata box
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(40, 146, width - 80, 108);
  ctx.strokeStyle = "#E2E8F0";
  ctx.strokeRect(40, 146, width - 80, 108);

  ctx.fillStyle = "#64748B";
  ctx.font = "600 13px Inter, sans-serif";
  ctx.fillText("WORKER", 60, 174);
  ctx.fillText("CLIENT", 340, 174);

  ctx.fillStyle = "#0F172A";
  ctx.font = "700 20px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText((workerProfile.name || "ShramVani Worker").slice(0, 20), 60, 204);
  ctx.fillText(client.client_name.slice(0, 20), 340, 204);

  ctx.fillStyle = "#475569";
  ctx.font = "500 14px Inter, sans-serif";
  ctx.fillText((workerProfile.trade || "Karigar").slice(0, 24), 60, 232);
  ctx.fillText(`${client.trade} • ${formatINR(client.daily_rate)}/d`, 340, 232);

  // Itemized lines
  const rows: Array<{ label: string; value: string; color: string }> = [
    {
      label: `${labels.earnedLabel} (${client.total_days}d @ ${formatINR(client.daily_rate)})`,
      value: `+${formatINR(client.total_earnings)}`,
      color: "#16A34A",
    },
    {
      label: labels.partsLabel,
      value: `+${formatINR(client.total_parts)}`,
      color: "#1D4ED8",
    },
    {
      label: labels.advanceLabel,
      value: `-${formatINR(client.total_advances)}`,
      color: "#DC2626",
    },
  ];
  if (client.total_payments > 0) {
    rows.push({
      label: labels.receivedLabel,
      value: `-${formatINR(client.total_payments)}`,
      color: "#0D9488",
    });
  }

  let y = 304;
  for (const row of rows) {
    ctx.fillStyle = "#475569";
    ctx.font = "600 18px Inter, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(row.label, 48, y);

    ctx.fillStyle = row.color;
    ctx.font = "800 20px Inter, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(row.value, width - 48, y);
    ctx.textAlign = "left";

    ctx.strokeStyle = "#F1F5F9";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(48, y + 16);
    ctx.lineTo(width - 48, y + 16);
    ctx.stroke();
    y += 48;
  }

  // Prominent Net Pending Box
  const netY = 516;
  ctx.fillStyle = "#EFF6FF";
  ctx.fillRect(40, netY, width - 80, 92);
  ctx.strokeStyle = "#BFDBFE";
  ctx.lineWidth = 2;
  ctx.strokeRect(40, netY, width - 80, 92);

  ctx.fillStyle = "#1E40AF";
  ctx.font = "700 16px Inter, sans-serif";
  ctx.fillText(labels.netPendingLabel.toUpperCase(), 62, netY + 34);

  ctx.fillStyle = "#0F172A";
  ctx.font = "800 38px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(formatINR(client.net_pending), 62, netY + 74);

  // Scannable UPI QR Code drawn directly onto canvas
  let qrImg: HTMLImageElement | null = null;
  if (upiLink) {
    const qrDataUrl = await QRCode.toDataURL(upiLink, {
      width: 196,
      margin: 1,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    });
    qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = qrDataUrl;
    });
  }

  const qrY = 638;
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#E2E8F0";
  ctx.fillRect(40, qrY, 186, 186);
  ctx.strokeRect(40, qrY, 186, 186);
  if (qrImg) {
    ctx.drawImage(qrImg, 46, qrY + 6, 174, 174);
  } else {
    ctx.fillStyle = "#64748B";
    ctx.font = "700 18px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("UPI QR placeholder", 133, qrY + 88);
    ctx.textAlign = "left";
  }

  ctx.fillStyle = "#0F172A";
  ctx.font = "800 20px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(`UPI: ${upiId}${upiLink ? "" : " (placeholder)"}`, 250, qrY + 56);

  ctx.fillStyle = "#475569";
  ctx.font = "500 15px Inter, sans-serif";
  ctx.fillText(labels.qrHint, 250, qrY + 90);

  ctx.fillStyle = "#64748B";
  ctx.font = "600 13px Inter, sans-serif";
  ctx.fillText("Verified via ShramVani Voice Bahi-Khata", 250, qrY + 150);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not encode Parchi PNG"));
    }, "image/png");
  });
}

export async function shareOrDownloadParchiPng(
  blob: Blob,
  clientName: string,
  summaryText: string
): Promise<"shared" | "downloaded"> {
  const safeName = clientName.replace(/[^A-Za-z0-9_-]+/g, "_");
  const filename = `ShramVani_Parchi_${safeName}.png`;
  const file = new File([blob], filename, { type: "image/png" });

  try {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title: `ShramVani Parchi — ${clientName}`,
        text: summaryText,
        files: [file],
      });
      return "shared";
    }
  } catch {
    // Fallback cleanly to direct PNG download if user cancels/browser blocks share sheet
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
