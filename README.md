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

2. **Deterministic Indian-Language Voice Engine (`backend/parser.py`)**
   - **Indian Spoken Numbers & Fractions:** Normalizes `aadha` (0.5), `dedh` (1.5), `dhai` (2.5), `saade cheh sau` (650), `saade saat sau` (750), `paune do hazaar` (1750), `do sau assi` (280), etc.
   - **Mid-Sentence Self-Correction:** `"500... nahi 600 kharchi liya"` resolves cleanly to `600`.
   - **Multi-Intent Splitting:** Splits one utterance into Earnings (`+₹`), Advances (`-₹`), and Out-of-Pocket Parts (`+₹`).
   - **Duplicate Client Disambiguation:** `"Sharma ji"` surfaces `Sharma Electronics` vs `Sharma ji (Flat 302)` for 1-tap resolution.
   - **Mandatory Confirmation Gate & Single-Slot Repair:** Never auto-saves; highlights any ambiguous amount/client in amber for 1-tap editing.
   - **Offline Voice Queue:** Toggle Offline mode in the TopBar to queue spoken commands in `localStorage` and auto-sync when back Online.

3. **Dues, WhatsApp UPI Bill & Income Passbook (`DuesTab.tsx`)**
   - Itemized client settlement modal with spoken math readback.
   - 1-tap **Send on WhatsApp** (`wa.me`) with embedded `upi://pay` link and visual SVG UPI QR code.
   - **ShramVani Income Passbook** summarizing verified monthly earnings and downloadable/printable summary proof.

4. **Bank SMS Translator & UPI Collect Scam Shield (`BankTab.tsx` & `backend/bank_analyzer.py`)**
   - Flags UPI Collect Request / PIN traps (`KYC-Verify`, `Enter UPI PIN to receive`) with a full-width **RED SCAM SHIELD ALERT** and spoken warning.
   - Translates cryptic charges (`MAB Penalty`, `NACH DR`, `SMS Chrg`) into plain, friendly speech.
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
