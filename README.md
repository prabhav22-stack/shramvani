# ShramVani — Voice-First Work, Wage & Financial Companion

**ShramVani** is a mobile-first, voice-first work ledger, wage settlement, and bank SMS protection app designed for India's blue-collar workforce (electricians, plumbers, painters, construction mistris, domestic helpers, drivers, and workshop karigars).

Created by **Prabhav Shankar** for **India Runs on Voice**, the **Scaler × Wispr Flow** hackathon.

It runs locally with **no AI API key required** (`docker compose up --build`), powered by a deterministic pan-Indian voice parser and SQLite. Neural speech synthesis uses `edge-tts` when internet is available and falls back to the device's browser voice when needed.

---

## One-Command Docker Startup

```bash
docker compose up --build
```

Then open **http://localhost:8000** in your browser (best viewed in mobile width or desktop's centered mobile frame).

> **Zero-Secret-Key Boot:** No `.env` file or `GEMINI_API_KEY` is required. If `GEMINI_API_KEY` is unset, ShramVani runs seamlessly on the deterministic Local Voice Engine and displays `"Local Voice Engine (API key not set)"` inside the Demo drawer.

---

## Key Features & Walkthrough

1. **Pan-Indian Language Picker (`LanguageScreen.tsx`)**
   - Supports **10 languages**: Hinglish, हिन्दी (Hindi), தமிழ் (Tamil), తెలుగు (Telugu), मराठी (Marathi), ಕನ್ನಡ (Kannada), বাংলা (Bengali), ગુજરાતી (Gujarati), മലയാളം (Malayalam), and Indian English.
   - Supports hands-free **"Speak your language"** voice selection and immediate spoken welcome greeting via Web Speech API.

2. **Pan-Indian Voice Engine (`backend/parser.py`, `indic-transliteration` + `rapidfuzz` + `dateparser`)**
   - **All-10-Languages Script Matching:** Automatically transliterates Devanagari, Tamil, Telugu, Kannada, Bengali, Gujarati, and Malayalam client names and spoken digits into Latin tokens with `rapidfuzz` phonetic fuzzy matching.
   - **Indian Spoken Numbers, Dates & Fractions:** Normalizes `aadha` (0.5), `dedh` (1.5), `dhai` (2.5), `saade cheh sau` (650), `saade saat sau` (750), `paune do hazaar` (1750), `do sau assi` (280), plus spoken relative dates (`कल`/`kal`, `परसों`/`parso`, `yesterday`).
   - **Mid-Sentence Self-Correction:** `"500... nahi 600 kharchi liya"` resolves cleanly to `600`.
   - **Multi-Intent Splitting:** Splits one utterance into Earnings (`+₹`), Advances (`-₹`), and Out-of-Pocket Parts (`+₹`).
   - **Duplicate Client Disambiguation:** `"Sharma ji"` surfaces `Sharma Electronics` vs `Sharma ji (Flat 302)` for 1-tap resolution.
   - **Mandatory Confirmation Gate & Single-Slot Repair:** Never auto-saves; highlights any ambiguous amount/client in amber for 1-tap editing.
   - **Offline-First PWA & Voice Queue (`vite-plugin-pwa`):** Installable PWA that caches app assets and last-loaded ledger/dues for offline viewing and queues spoken commands in `localStorage`. When connectivity returns, queued commands are reprocessed for review and confirmation before they are saved.

3. **Dues, WhatsApp UPI Bill & Real 1-Page PDF Passbook (`DuesTab.tsx` + `passbookPdf.ts` via `jsPDF` + `qrcode`)**
   - Itemized client settlement modal with spoken math readback and **edge-tts** neural Hindi/regional voice (`hi-IN-SwaraNeural` / `hi-IN-MadhurNeural` etc.).
   - 1-tap **Send on WhatsApp** (`wa.me`) with embedded `upi://pay` link and crisp **scannable UPI QR code** (`qrcode`).
   - **1-Tap Verified PDF Passbook (`ShramVani_Verified_Income_Passbook.pdf`)** generated offline via `jsPDF` with SHA-256 verification ID, optional e-Shram UAN, earnings KPIs, recent confirmed ledger entries, and scannable UPI QR thumbnail.

4. **Bank Screenshot Reader (`tesseract.js` Dark-Mode Canvas), SMS Translator & Scam Shield (`BankTab.tsx`, `ocr.ts`, `bank_analyzer.py`)**
   - **Vercel-Safe Pre-Warmed Screenshot Reading:** Pre-warms `tesseract.js` on Bank tab open, automatically detects & inverts dark-mode GPay/PhonePe/SMS screenshots on canvas (`luminance < 115`), checks confidence & length, and validates extracted text through strict server-side `is_bank_or_upi_message()` rules without hallucinating amounts.
   - **5-Family Scam Shield + 1930 Cyber Helpline:** Detects UPI Collect/PIN traps, Wrongly-Credited Refund traps, KYC/SIM/Electricity disconnection urgency links, Remote Screen-Sharing app scams (AnyDesk/TeamViewer/QuickSupport/RustDesk), and Fake PM-Kisan/e-Shram/Lottery registration fee traps — surfacing a full-width **RED SCAM SHIELD ALERT**, spoken warning, and direct **Call 1930 Cyber Helpline** button (`tel:1930`).
   - Auto-matches incoming UPI credits against open client pending dues for 1-tap **Mark as Paid**.

5. **One-Tap Live Demo Drawer (`DemoDrawer.tsx`)**
   - Tap **Demo** in the top bar to open **20 one-tap judge scenarios**. Each option drives the live app flow and demonstrates a specific capability:
     1. Add a new client with pay terms and a day off, starting from zero earnings and dues.
     2. Create a new work card.
     3. Correct a spoken amount mid-sentence and record expenses/materials.
     4. Resolve duplicate client names with a single selection.
     5. Prepare a client settlement and payment reminder.
     6. Detect a fake UPI Collect request asking for a PIN.
     7. Record a UPI payment against a client account.
     8. Log yesterday's work and material expense.
     9. Ask for today's earnings and outstanding dues.
     10. Resolve a missing or unclear client.
     11. Explain a bank charge, such as an MAB penalty.
     12. Mark a full day's attendance for a client.
     13. Mark a half day's attendance.
     14. Flag a wrong-credit refund scam.
     15. Flag a fake KYC or SIM-block threat.
     16. Flag a screen-sharing or remote-access scam.
     17. Flag a fake government-benefit processing fee.
     18. Open the monthly income passbook and PDF download.
     19. Queue a voice entry while offline.
     20. Open the bank screenshot checker for an uploaded image.
   - Demo data is opt-in. `POST /api/demo/seed` loads the six work cards and 23 ledger entries; `POST /api/demo/clear` clears work cards, ledger entries, and bank alerts; `POST /api/demo/reset` resets the database to the seeded demo dataset.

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

---

## How to Use ShramVani

### 1. Open the app and choose your language

1. Start ShramVani with Docker using the command above, or run the backend and frontend using the local development instructions.
2. Open **http://localhost:8000**. On first use, choose one of the 10 supported languages. You can select it by tapping a language or using **Speak your language**.
3. Press **Get Started**. When asked, choose **App Tour** to see the guide or **Skip** to start with an empty account. Skipping clears cards, ledger totals, bank alerts, queued entries, and today's attendance state. The choice is remembered, so choosing Skip on a later visit does not erase work you have since recorded. The tour can be replayed from **Tour** in the top bar.
4. Load sample records only when you choose **Start with Demo Data** in the tour or turn demo data on from the Demo panel. This loads the same six work cards and 23 ledger entries used by the demo scenarios. Choose **Start with an Empty Account** to clear the demo and begin with zero records.
5. Open the profile from the name/edit control in the top bar to set the worker's name, trade, UPI address, and preferred ShramVani voice. The app can run without API keys; an unset optional AI key keeps it in local mode.

### 2. Create a client or work card

1. Stay on **Log** and tap the large microphone. Allow microphone access if your browser asks.
2. Say the client's name, type of work, daily rate, payment cycle, and any weekly day off. For example: “Amit ji ke ghar naya painting ka kaam, saat sau pachaas rupaye daily, Sunday chhutti, Saturday payment.”
3. Review the draft card and correct any details before confirming. ShramVani asks before saving. If more than one client matches a name, tap the right client from the choices.
4. If you prefer not to speak, tap **Type** by the microphone and enter the same command.

### 3. Log work, expenses, payments, and attendance

1. On **Log**, tap the microphone and describe the work and any money received or spent. For example: “Aaj Ramesh ji ke yahan dedh din kaam, 500 nahi 600 kharchi liya, aur 280 ka brush kharida.”
2. Review the parsed entries. Tap a draft's category badge to change its type, or edit a highlighted field if the amount or client needs correction.
3. Confirm to save the entries. Use **Undo** if you need to reverse a recent saved entry.
4. To mark attendance, tap **Today's Attendance** on the client's active work card. It records one full workday for today, updates earnings and pending dues immediately, and changes the button to **Attendance marked today** (blue) for that client. Undo reverses the entry. You can also ask by voice to mark a client's full or half day, review the parsed entry, and confirm it.
5. To record a payment from a client, say who paid and how much, or try the **Record a UPI payment** judge demo.

### 4. Review dues and send a bill

1. Open **Dues** to see each client's pending balance and itemized work, materials, advances, and payments.
2. Ask by voice for a client's account or settlement, or select the client in the Dues view.
3. Review the settlement, then use the WhatsApp reminder/bill action to open a prepared message. The bill includes the configured UPI payment link and a scannable QR where available. Confirm details with the client before sending.
4. Open **Income Passbook** in Dues to review monthly totals. Use **Download PDF Passbook** to save the income summary.

### 5. Check a bank message or screenshot

1. Open **Bank** and choose a sample alert to try the analyzer, or upload a bank SMS/UPI screenshot.
2. For screenshots, the app first reads text in the browser, then checks whether the extracted content looks like a bank or UPI message. You can review the alert and use the available payment-matching action for recognized client credits.
3. Read the **Work in Progress** disclaimer shown above the upload control. Fraud detection uses basic methods and can miss or misclassify cases; verify suspicious messages with your bank and never share your UPI PIN or remote-access codes.

### 6. Run the judge demos

1. Tap **Demo** in the top bar to open the judge scenario drawer.
2. The drawer contains **20 one-tap scenarios** covering client setup, work and expenses, corrections, disambiguation, attendance, settlements, passbook, offline queue, bank screenshot reading, and five scam/charge examples. Each row shows what it will demonstrate and the sample worker utterance or message.
3. Use **Demo data ON/OFF** to load the six sample work cards and 23 ledger entries or clear demo data and return to an empty ledger. Choose **Reset Demo Data** to clear the current demo run; load demo data again if a scenario needs sample clients.
4. Select a scenario to watch the live app switch to the relevant screen, process the sample through the app, and show its result. If the app asks for confirmation, follow the highlighted confirmation action displayed in the flow.

### 7. Use voice when offline

If the app loses its connection, you can continue viewing already loaded ledger and dues data. Voice entries can be queued for synchronization. When online again, use **Sync now** on the queue banner; switching the app's online/offline control back to online also starts syncing queued entries. Review the entries in the app after syncing.

## Deployment and Data Persistence

The Docker deployment keeps SQLite inside the container at `/app/backend/shramvani.db`; the supplied Compose file does not configure a persistent volume, so removing/recreating the container removes its database. The Vercel serverless deployment currently uses SQLite under `/tmp`, which is temporary storage and is not shared across function instances. Treat the Vercel version as a prototype: records may not persist reliably across deployments, cold starts, or devices. A production multi-device release needs a shared persistent database. Empty-account and demo display choices are cached per browser; they do not provide cross-device account synchronization.
