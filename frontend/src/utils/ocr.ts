import { createWorker, Worker } from "tesseract.js";

export interface ExtractedScreenshotResult {
  text: string;
  confidence: number;
  darkModeInverted: boolean;
}

let sharedWorkerPromise: Promise<Worker> | null = null;
let activeProgressCb: ((pct: number) => void) | null = null;

/**
 * Lazily create and pre-warm a reusable tesseract.js worker in the background
 * so screenshot uploads finish fast without cold-start freezes.
 */
export function prewarmOcrWorker(): Promise<Worker> {
  if (!sharedWorkerPromise) {
    sharedWorkerPromise = createWorker("eng", 1, {
      logger: (m) => {
        if (m.status === "recognizing text" && typeof m.progress === "number" && activeProgressCb) {
          activeProgressCb(Math.min(99, Math.round(26 + m.progress * 73)));
        }
      },
    }).catch((err) => {
      sharedWorkerPromise = null;
      throw err;
    });
  }
  return sharedWorkerPromise;
}

/**
 * Preprocess uploaded screenshots on an offscreen canvas:
 * - Upscale cleanly (minWidth 1400px, maxWidth 2200px)
 * - Auto-detect Dark-Mode screenshots (avg luminance < 115) and invert colors into crisp dark ink on white paper
 * - Apply gentle grayscale contrast boost
 */
export async function preprocessScreenshotForOcr(
  file: Blob
): Promise<{ dataUrl: string; darkModeInverted: boolean }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read screenshot file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format"));
      img.onload = () => {
        const minWidth = 1400;
        const maxWidth = 2200;
        let targetW = img.width;
        if (img.width < minWidth) {
          targetW = Math.min(maxWidth, minWidth);
        } else if (img.width > maxWidth) {
          targetW = maxWidth;
        }
        const scale = targetW / Math.max(1, img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ dataUrl: String(reader.result), darkModeInverted: false });
          return;
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;

        // Calculate average luminance to detect Dark-Mode GPay / PhonePe / Android SMS screenshots
        let lumSum = 0;
        let sampleCount = 0;
        for (let i = 0; i < d.length; i += 16) {
          lumSum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          sampleCount++;
        }
        const avgLum = sampleCount > 0 ? lumSum / sampleCount : 255;
        const darkModeInverted = avgLum < 115;

        const contrast = 1.28;
        for (let i = 0; i < d.length; i += 4) {
          let lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          if (darkModeInverted) {
            lum = 255 - lum;
          }
          const adj = Math.max(0, Math.min(255, (lum - 128) * contrast + 128));
          d[i] = adj;
          d[i + 1] = adj;
          d[i + 2] = adj;
        }
        ctx.putImageData(imgData, 0, 0);
        resolve({ dataUrl: canvas.toDataURL("image/png"), darkModeInverted });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function blobToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = () => resolve(String(reader.result || ""));
    reader.readAsDataURL(file);
  });
}

export async function extractTextFromScreenshot(
  file: Blob,
  onProgress?: (pct: number) => void
): Promise<ExtractedScreenshotResult> {
  onProgress?.(10);
  const { dataUrl, darkModeInverted } = await preprocessScreenshotForOcr(file);
  onProgress?.(24);

  activeProgressCb = onProgress || null;
  try {
    const worker = await prewarmOcrWorker();
    const result = await worker.recognize(dataUrl);
    onProgress?.(100);
    const text = (result.data?.text || "").replace(/\s+/g, " ").trim();
    const confidence = typeof result.data?.confidence === "number" ? result.data.confidence : 0;
    return { text, confidence, darkModeInverted };
  } finally {
    activeProgressCb = null;
  }
}
