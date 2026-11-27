import { recognize } from "tesseract.js";

/**
 * Upscale small mobile screenshots and boost grayscale contrast on an offscreen canvas
 * so tesseract.js extracts crisp Indian bank SMS / UPI alert text accurately.
 */
export async function preprocessScreenshotForOcr(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read screenshot file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format"));
      img.onload = () => {
        const minWidth = 1000;
        const scale = img.width < minWidth ? Math.min(2.4, minWidth / Math.max(1, img.width)) : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        // Mild grayscale + contrast stretch for crisp text edges
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        const contrast = 1.32;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          const adj = Math.max(0, Math.min(255, (lum - 128) * contrast + 128));
          d[i] = adj;
          d[i + 1] = adj;
          d[i + 2] = adj;
        }
        ctx.putImageData(imgData, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function extractTextFromScreenshot(
  file: Blob,
  onProgress?: (pct: number) => void
): Promise<string> {
  onProgress?.(10);
  const preparedDataUrl = await preprocessScreenshotForOcr(file);
  onProgress?.(22);

  const result = await recognize(preparedDataUrl, "eng", {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        onProgress?.(Math.min(99, Math.round(25 + m.progress * 74)));
      }
    },
  });

  onProgress?.(100);
  return (result.data?.text || "").replace(/\s+/g, " ").trim();
}
