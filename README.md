# ShramVani — Voice-First Work, Wage & Financial Companion

**ShramVani** is a mobile-first, voice-first work ledger, wage settlement, and bank SMS protection app designed for India's blue-collar workforce (electricians, plumbers, painters, construction mistris, domestic helpers, drivers, and workshop karigars).

It boots and runs **100% locally with zero API keys required** (`docker compose up --build`), powered by a deterministic pan-Indian voice parser and SQLite.

---

## One-Command Docker Startup

```bash
docker compose up --build
```

Then open **http://localhost:8000** in your browser (best viewed in mobile width or desktop's centered mobile frame).

> **Zero-Secret-Key Boot:** No `.env` file or `GEMINI_API_KEY` is required. If `GEMINI_API_KEY` is unset, ShramVani runs seamlessly on the deterministic Local Voice Engine and displays `"Local Voice Engine (API key not set)"` inside the Demo drawer.

---

## Key Features & Walkthrough

1. **First-Screen Pan-Indian Language Picker (`LanguageScreen.tsx`)**
   - Supports **10 languages**: Hinglish, हिन्दी (Hindi), தமிழ் (Tamil), తెలుగు (Telugu), मराठी (Marathi), ಕನ್ನಡ (Kannada), বাংলা (Bengali), ગુજરાતી (Gujarati), മലയാളം (Malayalam), and Indian English.
   - Supports hands-free **"Speak your language"** voice selection and immediate spoken welcome greeting via Web Speech API.

2. **Pan-Indian Voice Engine (`backend/parser.py`, `indic-transliteration` + `rapidfuzz` + `dateparser`)**
   - **All-10-Languages Script Matching:** Automatically transliterates Devanagari, Tamil, Telugu, Kannada, Bengali, Gujarati, and Malayalam client names and spoken digits into Latin tokens with `rapidfuzz` phonetic fuzzy matching.
   - **Indian Spoken Numbers, Dates & Fractions:** Normalizes `aadha` (0.5), `dedh` (1.5), `dhai` (2.5), `saade cheh sau` (650), `saade saat sau` (750), `paune do hazaar` (1750), `do sau assi` (280), plus spoken relative dates (`कल`/`kal`, `परसों`/`parso`, `yesterday`).
   - **Mid-Sentence Self-Correction:** `"500... nahi 600 kharchi liya"` resolves cleanly to `600`.
   - **Multi-Intent Splitting:** Splits one utterance into Earnings (`+₹`), Advances (`-₹`), and Out-of-Pocket Parts (`+₹`).
   - **Duplicate Client Disambiguation:** `"Sharma ji"` surfaces `Sharma Electronics` vs `Sharma ji (Flat 302)` for 1-tap resolution.
   - **Mandatory Confirmation Gate & Single-Slot Repair:** Never auto-saves; highlights any ambiguous amount/client in amber for 1-tap editing.
   - **Offline-First PWA & Voice Queue (`vite-plugin-pwa`):** Installable PWA that caches app assets and last-loaded ledger/dues for offline viewing, queues spoken commands in `localStorage`, and auto-syncs when back Online.

3. **Dues, WhatsApp UPI Bill & Real 1-Page PDF Passbook (`DuesTab.tsx` + `passbookPdf.ts` via `jsPDF` + `qrcode`)**
   - Itemized client settlement modal with spoken math readback and **edge-tts** neural Hindi/regional voice (`hi-IN-SwaraNeural` / `hi-IN-MadhurNeural` etc.).
   - 1-tap **Send on WhatsApp** (`wa.me`) with embedded `upi://pay` link and crisp **scannable UPI QR code** (`qrcode`).
   - **1-Tap Verified PDF Passbook (`ShramVani_Verified_Income_Passbook.pdf`)** generated offline via `jsPDF` with SHA-256 verification ID, optional e-Shram UAN, earnings KPIs, recent confirmed ledger entries, and scannable UPI QR thumbnail.

4. **Bank Screenshot Reader (`tesseract.js` Dark-Mode Canvas), SMS Translator & Scam Shield (`BankTab.tsx`, `ocr.ts`, `bank_analyzer.py`)**
   - **Vercel-Safe Pre-Warmed Screenshot Reading:** Pre-warms `tesseract.js` on Bank tab open, automatically detects & inverts dark-mode GPay/PhonePe/SMS screenshots on canvas (`luminance < 115`), checks confidence & length, and validates extracted text through strict server-side `is_bank_or_upi_message()` rules without hallucinating amounts.
   - **5-Family Scam Shield + 1930 Cyber Helpline:** Detects UPI Collect/PIN traps, Wrongly-Credited Refund traps, KYC/SIM/Electricity disconnection urgency links, Remote Screen-Sharing app scams (AnyDesk/TeamViewer/QuickSupport/RustDesk), and Fake PM-Kisan/e-Shram/Lottery registration fee traps — surfacing a full-width **RED SCAM SHIELD ALERT**, spoken warning, and direct **Call 1930 Cyber Helpline** button (`tel:1930`).
   - Auto-matches incoming UPI credits against open client pending dues for 1-tap **Mark as Paid**.

5. **One-Tap Live Demo Drawer (`DemoDrawer.tsx`)**
   - Tap **Demo** in the top bar to run all 5 end-to-end scenarios or reset SQLite demo data (`POST /api/demo/reset`).

---

## Local Development (Without Docker)

### Backend + Tests
```bash
cd backend
pip install -r requirements.txt
pytest test_parser.py -v
uvicorn main:app --host 0.0.0.0 --port 8000
```

### Frontend Build
```bash
cd frontend
npm install
npm run build
```

Once `frontend/dist` is built, FastAPI serves the entire SPA directly on `http://localhost:8000`.
