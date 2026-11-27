import { LanguageCode } from "../types";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

/** Format rupee amount using Indian numbering (e.g., ₹1,200, ₹12,850) */
export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const hasFraction = Math.abs(abs - Math.round(abs)) > 0.009;
  const formatted = hasFraction
    ? inrDecimalFormatter.format(abs)
    : inrFormatter.format(Math.round(abs));
  return safe < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

const DATE_GROUP_LABELS: Record<LanguageCode, { today: string; yesterday: string }> = {
  hinglish: { today: "Aaj", yesterday: "Kal" },
  hi: { today: "आज", yesterday: "कल" },
  ta: { today: "இன்று", yesterday: "நேற்று" },
  te: { today: "ఈరోజు", yesterday: "నిన్న" },
  mr: { today: "आज", yesterday: "काल" },
  kn: { today: "ಇಂದು", yesterday: "ನಿನ್ನೆ" },
  bn: { today: "আজ", yesterday: "গতকাল" },
  gu: { today: "આજે", yesterday: "ગઈકાલે" },
  ml: { today: "ഇന്ന്", yesterday: "ഇന്നലെ" },
  en: { today: "Today", yesterday: "Yesterday" },
};

/** Parse ISO or SQLite 'YYYY-MM-DD HH:MM:SS' string into human-friendly date group + 12h time */
export function formatRelativeDateTime(
  isoOrSqlDate: string,
  lang: LanguageCode
): { dateGroup: string; timeLabel: string } {
  const labels = DATE_GROUP_LABELS[lang] || DATE_GROUP_LABELS.en;
  if (!isoOrSqlDate) {
    return { dateGroup: labels.today, timeLabel: "" };
  }

  // Handle SQLite 'YYYY-MM-DD HH:MM:SS' as local time
  const normalized = isoOrSqlDate.includes("T")
    ? isoOrSqlDate
    : isoOrSqlDate.replace(" ", "T");
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return { dateGroup: labels.today, timeLabel: "" };
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  const diffDays = Math.round((startOfToday.getTime() - startOfTarget.getTime()) / 86400000);

  let dateGroup: string;
  if (diffDays === 0) {
    dateGroup = labels.today;
  } else if (diffDays === 1) {
    dateGroup = labels.yesterday;
  } else {
    dateGroup = parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  }

  const timeLabel = parsed.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  return { dateGroup, timeLabel };
}

export type TradeIconKey =
  | "painting"
  | "electrical"
  | "plumbing"
  | "masonry"
  | "carpentry"
  | "driving"
  | "domestic"
  | "general";

export interface TradeMeta {
  iconKey: TradeIconKey;
  label: string;
  iconBg: string;
  iconText: string;
}

const TRADE_LABELS: Record<TradeIconKey, Partial<Record<LanguageCode, string>> & { en: string }> = {
  painting: {
    hinglish: "Painting",
    hi: "पेंटिंग",
    ta: "பெயிண்டிங்",
    te: "పెయింటింగ్",
    mr: "पेंटिंग",
    kn: "ಪೇಂಟಿಂಗ್",
    bn: "পেইন্টিং",
    gu: "પેઇન્ટિંગ",
    ml: "പെയിന്റിംഗ്",
    en: "Painting",
  },
  electrical: {
    hinglish: "Electrical",
    hi: "बिजली का काम",
    ta: "எலக்ட்ரிக்கல்",
    te: "ఎలక్ట్రికల్",
    mr: "इलेक्ट्रिकल",
    kn: "ಎಲೆಕ್ಟ್ರಿಕಲ್",
    bn: "ইলেকট্রিক্যাল",
    gu: "ઇલેક્ટ્રિકલ",
    ml: "ഇലക്ട്രിക്കൽ",
    en: "Electrical",
  },
  plumbing: {
    hinglish: "Plumbing",
    hi: "प्लंबिंग",
    ta: "பிளம்பிங்",
    te: "ప్లంబింగ్",
    mr: "प्लंबिंग",
    kn: "ಪ್ಲಂಬಿಂಗ್",
    bn: "প্লাম্বিং",
    gu: "પ્લમ્બિંગ",
    ml: "പ്ലംബിംഗ്",
    en: "Plumbing",
  },
  masonry: {
    hinglish: "Construction",
    hi: "राजमिस्त्री",
    ta: "கட்டுமானம்",
    te: "నిర్మాణం",
    mr: "बांधकाम",
    kn: "ನಿರ್ಮಾಣ",
    bn: "নির্মাণ কাজ",
    gu: "બાંધકામ",
    ml: "നിർമ്മാണം",
    en: "Masonry",
  },
  carpentry: {
    hinglish: "Carpentry",
    hi: "बढ़ई काम",
    ta: "தச்சு வேலை",
    te: "వడ్రంగి",
    mr: "सुतारकाम",
    kn: "ಬಡಗಿ ಕೆಲಸ",
    bn: "কাঠমিস্ত্রি",
    gu: "સુથારીકામ",
    ml: "മരപ്പണി",
    en: "Carpentry",
  },
  driving: {
    hinglish: "Driving",
    hi: "ड्राइविंग",
    ta: "டிரைவிಂಗ್",
    te: "డ్రైవింగ్",
    mr: "ड्रायव्हिंग",
    kn: "ಡ್ರೈವಿಂಗ್",
    bn: "ড্রাইভিং",
    gu: "ડ્રાઇવિંગ",
    ml: "ഡ്രൈവിംഗ്",
    en: "Driving",
  },
  domestic: {
    hinglish: "Domestic Help",
    hi: "घरेलू काम",
    ta: "வீட்டு வேலை",
    te: "ఇంటి పని",
    mr: "घरकाम",
    kn: "ಮನೆ ಕೆಲಸ",
    bn: "গৃহস্থালী কাজ",
    gu: "ઘરકામ",
    ml: "വീട്ടുജോലി",
    en: "Domestic Help",
  },
  general: {
    hinglish: "General Work",
    hi: "सामान्य काम",
    ta: "பொது வேலை",
    te: "సాధారణ పని",
    mr: "सामान्य काम",
    kn: "ಸಾಮಾನ್ಯ ಕೆಲಸ",
    bn: "সাধারণ কাজ",
    gu: "સામાન્ય કામ",
    ml: "പൊതുജോലി",
    en: "General Work",
  },
};

export function getTradeMeta(trade: string, lang: LanguageCode): TradeMeta {
  const low = (trade || "").toLowerCase();
  let iconKey: TradeIconKey = "general";
  let iconBg = "bg-stone-100";
  let iconText = "text-stone-700";

  if (low.includes("paint")) {
    iconKey = "painting";
    iconBg = "bg-violet-100";
    iconText = "text-violet-700";
  } else if (low.includes("electr") || low.includes("wiring")) {
    iconKey = "electrical";
    iconBg = "bg-amber-100";
    iconText = "text-amber-700";
  } else if (low.includes("plumb") || low.includes("pipe")) {
    iconKey = "plumbing";
    iconBg = "bg-sky-100";
    iconText = "text-sky-700";
  } else if (low.includes("mason") || low.includes("mistri") || low.includes("construct")) {
    iconKey = "masonry";
    iconBg = "bg-orange-100";
    iconText = "text-orange-700";
  } else if (low.includes("carpent")) {
    iconKey = "carpentry";
    iconBg = "bg-yellow-100";
    iconText = "text-yellow-800";
  } else if (low.includes("driv")) {
    iconKey = "driving";
    iconBg = "bg-emerald-100";
    iconText = "text-emerald-700";
  } else if (low.includes("domestic") || low.includes("clean")) {
    iconKey = "domestic";
    iconBg = "bg-teal-100";
    iconText = "text-teal-700";
  }

  const label = TRADE_LABELS[iconKey][lang] || trade || TRADE_LABELS[iconKey].en;
  return { iconKey, label, iconBg, iconText };
}

const PAYOUT_LABELS: Record<string, Partial<Record<LanguageCode, string>> & { en: string }> = {
  monthly: {
    hinglish: "Monthly",
    hi: "मासिक",
    ta: "மாதாந்திரம்",
    te: "నెలవారీ",
    mr: "मासिक",
    kn: "ಮಾಸಿಕ",
    bn: "মাসিক",
    gu: "માસિક",
    ml: "മാസികം",
    en: "Monthly",
  },
  weekly: {
    hinglish: "Weekly",
    hi: "साप्ताहिक",
    ta: "வாராந்திரம்",
    te: "వారానికోసారి",
    mr: "साप्ताहिक",
    kn: "ವಾರಕ್ಕೊಮ್ಮೆ",
    bn: "সাপ্তাহিক",
    gu: "સાપ્તાહિક",
    ml: "ആഴ്ചതോറും",
    en: "Weekly",
  },
  saturday: {
    hinglish: "Saturday",
    hi: "शनिवार",
    ta: "சனிக்கிழமை",
    te: "శనివారం",
    mr: "शनिवार",
    kn: "ಶನಿವಾರ",
    bn: "শনিবার",
    gu: "શનિવાર",
    ml: "ശനിയാഴ്ച",
    en: "Saturday",
  },
  sunday: {
    hinglish: "Sunday",
    hi: "रविवार",
    ta: "ஞாயிறு",
    te: "ఆదివారం",
    mr: "रविवार",
    kn: "ಭಾನುವಾರ",
    bn: "রবিবার",
    gu: "રવિવાર",
    ml: "ഞായറാഴ്ച",
    en: "Sunday",
  },
  "per job": {
    hinglish: "Per job",
    hi: "काम के बाद",
    ta: "வேலை முடிந்ததும்",
    te: "పని పూర్తయ్యాక",
    mr: "कामानंतर",
    kn: "ಕೆಲಸ ಮುಗಿದ ನಂತರ",
    bn: "কাজের শেষে",
    gu: "કામ પછી",
    ml: "ജോലിക്ക് ശേഷം",
    en: "Per job",
  },
  daily: {
    hinglish: "Daily",
    hi: "रोज़ाना",
    ta: "தினசரி",
    te: "రోజువారీ",
    mr: "रोज",
    kn: "ಪ್ರತಿದಿನ",
    bn: "দৈনিক",
    gu: "રોજ",
    ml: "ദിവസേന",
    en: "Daily",
  },
};

const LEAVE_LABELS: Record<string, Partial<Record<LanguageCode, string>> & { en: string }> = {
  "sunday chhutti": {
    hinglish: "Sunday chhutti",
    hi: "रविवार छुट्टी",
    ta: "ஞாயிறு விடுமுறை",
    te: "ఆదివారం సెలవు",
    mr: "रविवार सुट्टी",
    kn: "ಭಾನುವಾರ ರಜೆ",
    bn: "রবিবার ছুটি",
    gu: "રવિવાર રજા",
    ml: "ഞായർ അവധി",
    en: "Sunday off",
  },
  "no leave": {
    hinglish: "No leave",
    hi: "छुट्टी नहीं",
    ta: "விடுமுறை இல்லை",
    te: "సెలవు లేదు",
    mr: "सुट्टी नाही",
    kn: "ರಜೆ ಇಲ್ಲ",
    bn: "ছুটি নেই",
    gu: "રજા નથી",
    ml: "അവധി ഇല്ല",
    en: "No leave",
  },
};

/** Localize payout cycle and omit empty / "None" leave rules completely */
export function formatPayoutMeta(
  payoutCycle: string,
  leaveRule: string | null | undefined,
  lang: LanguageCode
): string {
  const cycleLow = (payoutCycle || "Weekly").trim().toLowerCase();
  const localizedCycle =
    PAYOUT_LABELS[cycleLow]?.[lang] || PAYOUT_LABELS[cycleLow]?.en || payoutCycle;

  const rawLeave = (leaveRule || "").trim();
  const leaveLow = rawLeave.toLowerCase();
  if (!rawLeave || leaveLow === "none" || leaveLow === "null" || leaveLow === "n/a") {
    return localizedCycle;
  }
  const localizedLeave =
    LEAVE_LABELS[leaveLow]?.[lang] || LEAVE_LABELS[leaveLow]?.en || rawLeave;
  return `${localizedCycle} • ${localizedLeave}`;
}
