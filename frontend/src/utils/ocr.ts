/// <reference types="vite/client" />
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import englishData from "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url";
import { createWorker, Worker } from "tesseract.js";

export interface ExtractedScreenshotResult {
  text: string;
  confidence: number;
  darkModeInverted: boolean;
}

let sharedWorkerPromise: Promise<Worker> | null = null;
let activeProgressCb: ((pct: number) => void) | null = null;

/**
 * Lazily create and pre-warm a reusable tesseract.js worker when Bank tab opens
 * so screenshot checks stay fast on mobile browsers without server ML bloat.
 */
export function prewarmOcrWorker(): Promise<Worker> {
  if (!sharedWorkerPromise) {
    sharedWorkerPromise = createWorker("eng", 1, {
      langPath:new URL(".",new URL(englishData,window.location.href)).href,
      workerPath, corePath, workerBlobURL:false,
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
 * - Scale cleanly (minWidth: 1400px, maxWidth: 2200px)
 * - Auto-detect Dark-Mode screenshots (avg luminance < 115) & invert RGB to crisp dark ink on white
 * - Apply grayscale + contrast stretch
 */
export async function preprocessBankScreenshot(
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
        const scale = Math.min(targetW / Math.max(1, img.width), 6000 / Math.max(1,img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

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

        let lumSum = 0;
        let sampleCount = 0;
        for (let i = 0; i < d.length; i += 16) {
          lumSum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          sampleCount++;
        }
        const avgLum = sampleCount > 0 ? lumSum / sampleCount : 255;
        const darkModeInverted = avgLum < 115;

        const contrast = 1.32;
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

export async function extractTextFromScreenshot(
  file: Blob,
  onProgress?: (pct: number) => void
): Promise<ExtractedScreenshotResult> {
  onProgress?.(10);
  const { dataUrl, darkModeInverted } = await preprocessBankScreenshot(file);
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
