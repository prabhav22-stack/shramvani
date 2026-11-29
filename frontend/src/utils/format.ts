import { ClientDueSummary, LanguageCode } from "../types";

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

const LOCALE_MAP: Record<LanguageCode, string> = {
  hinglish: "en-IN",
  hi: "hi-IN",
  ta: "ta-IN",
  te: "te-IN",
  mr: "mr-IN",
  kn: "kn-IN",
  bn: "bn-IN",
  gu: "gu-IN",
  ml: "ml-IN",
  en: "en-IN",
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
    dateGroup = parsed.toLocaleDateString(LOCALE_MAP[lang] || "en-IN", {
      day: "numeric",
      month: "short",
    });
  }

  const timeLabel = parsed.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  return { dateGroup, timeLabel };
}

/** Time-of-day warm human greeting */
export function getGreetingByTime(lang: LanguageCode, nickname?: string): string {
  const hour = new Date().getHours();
  const slot: "morning" | "afternoon" | "evening" =
    hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";

  const greetings: Record<LanguageCode, Record<"morning" | "afternoon" | "evening", string>> = {
    hinglish: { morning: "Suprabhat", afternoon: "Namaste", evening: "Shubh Sandhya" },
    hi: { morning: "सुप्रभात", afternoon: "नमस्ते", evening: "शुभ संध्या" },
    ta: { morning: "காலை வணக்கம்", afternoon: "வணக்கம்", evening: "மாலை வணக்கம்" },
    te: { morning: "శుభోదయం", afternoon: "నమస్కారం", evening: "శుభ సాయంత్రం" },
    mr: { morning: "सुप्रभात", afternoon: "नमस्कार", evening: "शुभ संध्या" },
    kn: { morning: "ಶುಭೋದಯ", afternoon: "ನಮಸ್ಕಾರ", evening: "ಶುಭ ಸಂಜೆ" },
    bn: { morning: "সুপ্রভাত", afternoon: "নমস্কার", evening: "শুভ সন্ধ্যা" },
    gu: { morning: "સુપ્રભાત", afternoon: "નમસ્તે", evening: "શુભ સાંજ" },
    ml: { morning: "സുപ്രഭാതം", afternoon: "നമസ്കാരം", evening: "ശുഭ സായാഹ്നം" },
    en: { morning: "Good morning", afternoon: "Namaste", evening: "Good evening" },
  };

  const defaultSuffix: Record<LanguageCode, string> = {
    hinglish: "Saathi ji",
    hi: "साथी जी",
    ta: "நண்பரே",
    te: "మిత్రమా",
    mr: "मित्र जी",
    kn: "ಗೆಳೆಯರೇ",
    bn: "বন্ধু",
    gu: "મિત્ર જી",
    ml: "സുഹൃത്തേ",
    en: "Friend",
  };

  const base = greetings[lang]?.[slot] || greetings.en[slot];
  const namePart = nickname?.trim() || defaultSuffix[lang] || "Saathi ji";
  return `${base}, ${namePart}`;
}

export function formatShortDate(lang: LanguageCode): string {
  try {
    return new Date().toLocaleDateString(LOCALE_MAP[lang] || "en-IN", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  }
}

/** Visual day badge for earning rows (☀️ Full day, 🌗 Half day, ☀️🌗 1.5 days) */
export function formatDayBadge(days: number | null | undefined, lang: LanguageCode): string | null {
  if (!days || days <= 0) return null;
  const fullLabels: Record<LanguageCode, string> = {
    hinglish: "Full din",
    hi: "पूरा दिन",
    ta: "முழு நாள்",
    te: "పూర్తి రోజు",
    mr: "पूर्ण दिवस",
    kn: "ಪೂರ್ಣ ದಿನ",
    bn: "পুরো দিন",
    gu: "આખો દિવસ",
    ml: "മുഴുവൻ ദിവസം",
    en: "Full day",
  };
  const halfLabels: Record<LanguageCode, string> = {
    hinglish: "Aadha din",
    hi: "आधा दिन",
    ta: "அரை நாள்",
    te: "సగం రోజు",
    mr: "अर्धा दिवस",
    kn: "ಅರ್ಧ ದಿನ",
    bn: "অর্ধেক দিন",
    gu: "અડધો દિવસ",
    ml: "അര ദിവസം",
    en: "Half day",
  };
  const oneHalfLabels: Record<LanguageCode, string> = {
    hinglish: "Dedh din",
    hi: "डेढ़ दिन",
    ta: "1.5 நாள்",
    te: "1.5 రోజు",
    mr: "दीड दिवस",
    kn: "1.5 ದಿನ",
    bn: "দেড় দিন",
    gu: "દોઢ દિવસ",
    ml: "1.5 ദിവസം",
    en: "1.5 days",
  };

  if (Math.abs(days - 1) < 0.01) return `☀️ ${fullLabels[lang] || fullLabels.en}`;
  if (Math.abs(days - 0.5) < 0.01) return `🌗 ${halfLabels[lang] || halfLabels.en}`;
  if (Math.abs(days - 1.5) < 0.01) return `☀️🌗 ${oneHalfLabels[lang] || oneHalfLabels.en}`;
  const unitMap: Record<LanguageCode, string> = {
    hinglish: "din",
    hi: "दिन",
    ta: "நாள்",
    te: "రోజులు",
    mr: "दिवस",
    kn: "ದಿನ",
    bn: "দিন",
    gu: "દિવસ",
    ml: "ദിവസം",
    en: "days",
  };
  return `☀️ ${days} ${unitMap[lang] || "days"}`;
}

export function getWeekdayShorts(lang: LanguageCode): string[] {
  const map: Record<LanguageCode, string[]> = {
    hinglish: ["Som", "Mangal", "Budh", "Guru", "Shukra", "Shani", "Ravi"],
    hi: ["सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि", "रवि"],
    ta: ["திங்", "செவ்", "புத", "வியா", "வெள்", "சனி", "ஞாயி"],
    te: ["సోమ", "మంగ", "బుధ", "గురు", "శుక్ర", "శని", "ఆది"],
    mr: ["सोम", "मंगळ", "बुध", "गुरु", "शुक्र", "शनि", "रवि"],
    kn: ["ಸೋಮ", "ಮಂಗಳ", "ಬುಧ", "ಗುರು", "ಶುಕ್ರ", "ಶನಿ", "ರವಿ"],
    bn: ["সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি", "রবি"],
    gu: ["સોમ", "મંગળ", "બુધ", "ગુરુ", "શુક્ર", "શનિ", "રવિ"],
    ml: ["തിങ്ക", "ചൊവ്വ", "ബുധ", "വ്യാഴ", "വെള്ളി", "ശനി", "ഞായ"],
    en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  };
  return map[lang] || map.en;
}

/**
 * Localize seeded/standard ledger notes across all 10 languages so no raw English leaks.
 */
export function localizeLedgerNote(note: string, lang: LanguageCode): string {
  const trimmed = (note || "").trim();
  if (!trimmed || lang === "en" || lang === "hinglish") return trimmed;

  const exactMap: Record<string, Partial<Record<LanguageCode, string>>> = {
    "1.5 days MCB board & wiring": {
      hi: "1.5 दिन MCB बोर्ड व वायरिंग",
      mr: "1.5 दिवस MCB बोर्ड व वायरिंग",
      ta: "1.5 நாள் MCB போர்டு & வயரிங்",
      te: "1.5 రోజులు MCB బోర్డ్ & వైరింగ్",
      kn: "1.5 ದಿನ MCB ಬೋರ್ಡ್ ಮತ್ತು ವೈರಿಂಗ್",
      bn: "1.5 দিন MCB বোর্ড ও ওয়্যারিং",
      gu: "1.5 દિવસ MCB બોર્ડ અને વાયરિંગ",
      ml: "1.5 ദിവസം MCB ബോർഡ് & വയറിംഗ്",
    },
    "Tea & lunch kharchi": {
      hi: "चाय व दोपहर के खाने की खर्ची",
      mr: "चहा आणि जेवणाची उचल",
      ta: "டீ & மதிய உணவு முன்பணம்",
      te: "టీ & భోజనం ఖర్చు అడ్వాన్స్",
      kn: "ಚಹಾ ಮತ್ತು ಊಟದ ಖರ್ಚು",
      bn: "চা ও দুপুরের খাবারের খরচ",
      gu: "ચા અને જમવાનો ઉપાડ",
      ml: "ചായയും ഭക്ഷണവും അഡ്വാൻസ്",
    },
    "Sandpaper & turpentine oil": {
      hi: "रेगमाल और तारपीन का तेल",
      mr: "सँडपेपर आणि टर्पेन्टाइन तेल",
      ta: "சிறுதாள் மற்றும் டர்பன்டைன் எண்ணெய்",
      te: "సాండ్‌పేపర్ & టర్పెంటైన్ ఆయిల్",
      kn: "ಸ್ಯಾಂಡ್‌ಪೇಪರ್ ಮತ್ತು ಟರ್ಪಂಟೈನ್ ಎಣ್ಣೆ",
      bn: "শিরীষ কাগজ ও তার্পিন তেল",
      gu: "કાચકાગળ અને ટર્પેન્ટાઇન તેલ",
      ml: "സാൻഡ്പേപ്പറും ടർപന്റൈൻ ഓയിലും",
    },
    "Full day wall primer & putty": {
      hi: "पूरा दिन दीवार प्राइमर व पुट्टी",
      mr: "पूर्ण दिवस भिंत प्रायमर व पुट्टी",
      ta: "முழு நாள் சுவர் பிரைமர் & புட்டி",
      te: "పూర్తి రోజు గోడ ప్రైమర్ & పుట్టీ",
      kn: "ಪೂರ್ಣ ದಿನ ಗೋಡೆ ಪ್ರೈಮರ್ ಮತ್ತು ಪುಟ್ಟಿ",
      bn: "পুরো দিন দেওয়াল প্রাইমার ও পুটি",
      gu: "આખો દિવસ દીવાલ પ્રાઇમર અને પુટ્ટી",
      ml: "മുഴുവൻ ദിവസം വാൾ പ്രൈമർ & പുട്ടി",
    },
    "Advance / Kharchi": {
      hi: "नकद खर्ची / एडवांस",
      mr: "रोख उचल / अ‍ॅडव्हान्स",
      ta: "ரொக்க முன்பணம்",
      te: "నగదు అడ్వాన్స్",
      kn: "ನಗದು ಅಡ್ವಾನ್ಸ್",
      bn: "নগদ অ্যাডভান্স",
      gu: "રોકડ ઉપાડ",
      ml: "ക്യാഷ് അഡ്വാൻസ്",
    },
    "Brush": {
      hi: "ब्रश (सामान)",
      mr: "ब्रश (सामान)",
      ta: "பிரஷ் (பொருட்கள்)",
      te: "బ్రష్ (సామాన్లు)",
      kn: "ಬ್ರಷ್ (ಸಾಮಾನು)",
      bn: "ব্রাশ (জিনিসপত্র)",
      gu: "બ્રશ (સામાન)",
      ml: "ബ്രഷ് (സാധനങ്ങൾ)",
    },
  };

  if (exactMap[trimmed]?.[lang]) {
    return exactMap[trimmed][lang]!;
  }

  const m = trimmed.match(/^(\d+(?:\.\d+)?)\s*day\(s\)\s*work\s*@\s*₹(\d+(?:\.\d+)?)\/day(.*)$/i);
  if (m) {
    const [, days, rate, rest] = m;
    const dayWord: Record<LanguageCode, string> = {
      hinglish: "din kaam",
      hi: "दिन काम",
      ta: "நாள் வேலை",
      te: "రోజులు పని",
      mr: "दिवस काम",
      kn: "ದಿನ ಕೆಲಸ",
      bn: "দিন কাজ",
      gu: "દિવસ કામ",
      ml: "ദിവസം ജോലി",
      en: "day(s) work",
    };
    const perUnit: Record<LanguageCode, string> = {
      hinglish: "din",
      hi: "दिन",
      ta: "நாள்",
      te: "రోజు",
      mr: "दिवस",
      kn: "ದಿನ",
      bn: "দিন",
      gu: "દિવસ",
      ml: "ദിവസം",
      en: "day",
    };
    return `${days} ${dayWord[lang] || "days"} (₹${rate}/${perUnit[lang] || "day"})${rest ? " " + rest : ""}`;
  }

  if (trimmed.toLowerCase().startsWith("settlement payment received")) {
    const prefixMap: Partial<Record<LanguageCode, string>> = {
      hi: "हिसाब भुगतान प्राप्त",
      mr: "हिशोब रक्कम प्राप्त",
      ta: "கணக்கு தொகை பெறப்பட்டது",
      te: "లెక్క చెల్లింపు అందింది",
      kn: "ಲೆಕ್ಕ ಪಾವತಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ",
      bn: "হিসাবের টাকা পাওয়া গেছে",
      gu: "હિસાબ ચુકવણી મળી",
      ml: "കണക്ക് തുക ലഭിച്ചു",
    };
    if (prefixMap[lang]) {
      return trimmed.replace("Settlement payment received", prefixMap[lang]!);
    }
  }

  return trimmed;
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
    hi: "बिजली काम",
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
  let iconBg = "bg-[#EFEAE0]";
  let iconText = "text-[#44403C]";

  if (low.includes("paint")) {
    iconKey = "painting";
    iconBg = "bg-[#F3ECE6]";
    iconText = "text-[#9A3412]";
  } else if (low.includes("electr") || low.includes("wiring")) {
    iconKey = "electrical";
    iconBg = "bg-[#FEF3C7]";
    iconText = "text-[#B45309]";
  } else if (low.includes("plumb") || low.includes("pipe")) {
    iconKey = "plumbing";
    iconBg = "bg-[#E6F1F5]";
    iconText = "text-[#0E5A6F]";
  } else if (low.includes("mason") || low.includes("mistri") || low.includes("construct")) {
    iconKey = "masonry";
    iconBg = "bg-[#FCECE6]";
    iconText = "text-[#B83312]";
  } else if (low.includes("carpent")) {
    iconKey = "carpentry";
    iconBg = "bg-[#F7EFE2]";
    iconText = "text-[#78350F]";
  } else if (low.includes("driv")) {
    iconKey = "driving";
    iconBg = "bg-[#E9F7F1]";
    iconText = "text-[#0D7A52]";
  } else if (low.includes("domestic") || low.includes("clean")) {
    iconKey = "domestic";
    iconBg = "bg-[#EAF8F6]";
    iconText = "text-[#0F766E]";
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

/** Build localized Polite or Detailed WhatsApp reminder text */
export function buildLocalizedWhatsAppBill(
  client: ClientDueSummary,
  upiId: string,
  mode: "polite" | "detailed",
  lang: LanguageCode,
  isPlaceholder = false
): string {
  const amt = Math.max(0, Math.round(client.net_pending));
  const trade = getTradeMeta(client.trade, lang).label;
  const placeholderNote = lang === "hi"
    ? " (placeholder — अपनी UPI ID डालें)"
    : lang === "hinglish"
    ? " (placeholder — apni UPI ID se badlein)"
    : " (placeholder — replace with your own)";
  const upiLine = `UPI ID: ${upiId}${isPlaceholder ? placeholderNote : ""}`;

  if (lang === "hi") {
    if (mode === "polite") {
      return [
        `नमस्ते ${client.client_name},`,
        `${trade} काम का कुल ${formatINR(amt)} बकाया है।`,
        `कृपया सुविधा अनुसार इस UPI ID पर भुगतान करें:`,
        upiLine,
        `धन्यवाद — ShramVani`,
      ].join("\n");
    }
    return [
      `नमस्ते ${client.client_name},`,
      `ShramVani पूरा हिसाब (${trade}):`,
      `• काम (${client.total_days} दिन): ${formatINR(client.total_earnings)}`,
      `• सामान / पार्ट्स: +${formatINR(client.total_parts)}`,
      `• खर्ची / एडवांस: -${formatINR(client.total_advances)}`,
      client.total_payments > 0 ? `• प्राप्त भुगतान: -${formatINR(client.total_payments)}` : null,
      `*कुल बाकी: ${formatINR(amt)}*`,
      ``,
      `UPI से भुगतान करें:`,
      upiLine,
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (lang === "en") {
    if (mode === "polite") {
      return [
        `Namaste ${client.client_name},`,
        `A gentle reminder for ${trade} work: ${formatINR(amt)} is pending.`,
        `Pay using this UPI ID:`,
        upiLine,
        `Thank you — ShramVani`,
      ].join("\n");
    }
    return [
      `Namaste ${client.client_name},`,
      `ShramVani Itemized Bill (${trade}):`,
      `• Work (${client.total_days} days): ${formatINR(client.total_earnings)}`,
      `• Parts / Material: +${formatINR(client.total_parts)}`,
      `• Advance Taken: -${formatINR(client.total_advances)}`,
      client.total_payments > 0 ? `• Paid: -${formatINR(client.total_payments)}` : null,
      `*Net Pending Due: ${formatINR(amt)}*`,
      ``,
      `Pay via UPI ID:`,
      upiLine,
    ]
      .filter(Boolean)
      .join("\n");
  }

  // Hinglish + warm regional fallback
  if (mode === "polite") {
    return [
      `Namaste ${client.client_name},`,
      `${trade} kaam ka ${formatINR(amt)} baaki hai ji.`,
      `Suvidha anusaar is UPI ID par pay karein:`,
      upiLine,
      `Dhanyavaad — ShramVani`,
    ].join("\n");
  }

  return [
    `Namaste ${client.client_name},`,
    `ShramVani Hisaab (${trade}):`,
    `• Kaam (${client.total_days} din): ${formatINR(client.total_earnings)}`,
    `• Samaan / Parts: +${formatINR(client.total_parts)}`,
    `• Advance / Kharchi: -${formatINR(client.total_advances)}`,
    client.total_payments > 0 ? `• Paid: -${formatINR(client.total_payments)}` : null,
    `*Kul Baaki (Net Due): ${formatINR(amt)}*`,
    ``,
    `UPI ID par pay karein:`,
    upiLine,
  ]
    .filter(Boolean)
    .join("\n");
}
