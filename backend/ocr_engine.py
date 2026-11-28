from __future__ import annotations

import logging
from io import BytesIO
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageEnhance, ImageOps, ImageStat

logger = logging.getLogger("shramvani.ocr")

_ocr_engine: Any = None


def _get_ocr_engine() -> Any:
    global _ocr_engine
    if _ocr_engine is None:
        try:
            from rapidocr_onnxruntime import RapidOCR

            _ocr_engine = RapidOCR()
        except ImportError:
            from rapidocr import RapidOCR

            _ocr_engine = RapidOCR()
    return _ocr_engine


def _run_ocr_on_pil(img: Image.Image) -> Tuple[str, float, int]:
    engine = _get_ocr_engine()
    arr = np.array(img)
    out = engine(arr)

    # rapidocr_onnxruntime returns (result_list, elapsed); newer rapidocr returns RapidOCROutput
    raw_items: Optional[List[Any]] = None
    if isinstance(out, tuple) and len(out) >= 1:
        raw_items = out[0]
    elif hasattr(out, "boxes") and hasattr(out, "txts") and hasattr(out, "scores"):
        boxes = out.boxes or []
        txts = out.txts or []
        scores = out.scores or []
        raw_items = list(zip(boxes, txts, scores))

    if not raw_items:
        return "", 0.0, 0

    kept: List[Tuple[float, str, float]] = []
    for item in raw_items:
        if not isinstance(item, (list, tuple)) or len(item) < 3:
            continue
        box, txt, score = item[0], str(item[1] or "").strip(), float(item[2] or 0.0)
        if not txt or score < 0.45:
            continue
        top_y = float(box[0][1]) if (isinstance(box, (list, tuple)) and box) else 0.0
        kept.append((top_y, txt, score))

    if not kept:
        return "", 0.0, 0

    kept.sort(key=lambda r: r[0])
    joined = " ".join(r[1] for r in kept).strip()
    avg_conf = round(sum(r[2] for r in kept) / len(kept), 4)
    return joined, avg_conf, len(kept)


def _enhance_for_dark_or_low_contrast(img: Image.Image) -> Image.Image:
    gray = img.convert("L")
    mean_lum = ImageStat.Stat(gray).mean[0]
    work = ImageOps.invert(img) if mean_lum < 115 else img.copy()
    work = ImageEnhance.Contrast(work).enhance(1.65)
    work = ImageEnhance.Sharpness(work).enhance(1.4)
    return work


def extract_text_from_image_bytes(image_bytes: bytes) -> Dict[str, Any]:
    """
    Extract readable text from an uploaded screenshot using RapidOCR (PP-OCRv4 ONNX).
    Handles PNG/JPG/WEBP, downscales oversized screenshots (>1800px wide), filters
    low-confidence noise (<0.45), and retries once on contrast-enhanced/inverted copy.
    """
    if not image_bytes:
        return {"text": "", "avg_confidence": 0.0, "line_count": 0}

    with Image.open(BytesIO(image_bytes)) as opened:
        img = opened.convert("RGB")
        if img.width > 1800:
            ratio = 1800.0 / float(img.width)
            new_h = max(1, int(round(img.height * ratio)))
            img = img.resize((1800, new_h), Image.Resampling.LANCZOS)

        text, avg_conf, count = _run_ocr_on_pil(img)
        if not text or avg_conf < 0.45:
            enhanced = _enhance_for_dark_or_low_contrast(img)
            text2, avg_conf2, count2 = _run_ocr_on_pil(enhanced)
            if len(text2) > len(text) or avg_conf2 > avg_conf:
                text, avg_conf, count = text2, avg_conf2, count2

    return {
        "text": text,
        "avg_confidence": avg_conf,
        "line_count": count,
    }
