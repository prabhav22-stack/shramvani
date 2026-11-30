import { LanguageCode } from "../types";

export interface TutorialUiLabels {
  tourBtn: string;
  replayTourBtn: string;
  skip: string;
  back: string;
  next: string;
  replayAudio: string;
  audioOn: string;
  audioOff: string;
  stepOf: string; // e.g. "Step {current} / {total}"
  loadSampleStart: string;
  startFresh: string;
}

export interface TutorialStepContent {
  step: number;
  title: string;
  bullets: string[];
  spokenFemale: string;
  spokenMale: string;
  targetTour: string | null;
  tab: "log" | "dues" | "bank";
  subView?: "worklog" | "passbook";
}

export interface TutorialLangBundle {
  ui: TutorialUiLabels;
  steps: TutorialStepContent[];
}

export const TUTORIAL_BY_LANG: Record<LanguageCode, TutorialLangBundle> = {
  hinglish: {
    ui: {
      tourBtn: "गाइड",
      replayTourBtn: "ऐप टूर देखें",
      skip: "छोड़ें",
      back: "पीछे",
      next: "आगे",
      replayAudio: "फिर सुनें",
      audioOn: "आवाज़ चालू",
      audioOff: "आवाज़ बंद",
      stepOf: "कदम {current} / {total}",
      loadSampleStart: "डेमो डेटा के साथ शुरू करें",
      startFresh: "खाली खाते से शुरुआत करें",
    },
    steps: [
      {
        step: 1,
        title: "नमस्ते! श्रमवाणी में आपका स्वागत है",
        bullets: [
          "आपका बोलकर चलने वाला स्मार्ट बही-खाता और UPI सुरक्षा साथी।",
          "लिखने की झंझट नहीं — बस बोलें, काम और पैसे अपने आप दर्ज होंगे।",
          "बिना इंटरनेट (ऑफलाइन) भी चलता है, आपकी अपनी भाषा में।",
        ],
        spokenFemale:
          "नमस्ते! श्रमवाणी में आपका स्वागत है। मैं आपकी डिजिटल बही-खाता साथी हूँ। यहाँ आप बस बोलकर अपना रोज़ का काम, दिहाड़ी, बकाया और बैंक की सुरक्षा सब कुछ संभाल सकती हैं, वो भी बिना किसी टाइपिंग के। आइए आठ आसान कदमों में पूरा ऐप देख लेते हैं।",
        spokenMale:
          "नमस्ते! श्रमवाणी में आपका स्वागत है। मैं आपकी डिजिटल बही-खाता साथी हूँ। यहाँ आप बस बोलकर अपना रोज़ का काम, दिहाड़ी, बकाया और बैंक की सुरक्षा सब कुछ संभाल सकते हैं, वो भी बिना किसी टाइपिंग के। आइए आठ आसान कदमों में पूरा ऐप देख लेते हैं।",
        targetTour: null,
        tab: "log",
      },
      {
        step: 2,
        title: "ऊपरी पट्टी: भाषा, प्रोफ़ाइल और डेमो",
        bullets: [
          "यहाँ से कभी भी अपनी भाषा, नाम, काम और UPI ID बदलें।",
          "डेमो बटन इस प्रोटोटाइप और इसकी सुविधाओं को जाँचने के लिए है।",
          "ऊपर दिखता है कि ऐप ऑनलाइन है या ऑफलाइन सुरक्षित मोड में।",
        ],
        spokenFemale:
          "सबसे ऊपर की पट्टी से आप अपनी भाषा, नाम और UPI ID बदल सकती हैं। डेमो बटन इस प्रोटोटाइप और इसकी सुविधाओं को जाँचने के लिए है।",
        spokenMale:
          "सबसे ऊपर की पट्टी से आप अपनी भाषा, नाम और UPI ID बदल सकते हैं। डेमो बटन इस प्रोटोटाइप और इसकी सुविधाओं को जाँचने के लिए है।",
        targetTour: "topbar",
        tab: "log",
      },
      {
        step: 3,
        title: "एक नज़र में कमाई और बकाया हिसाब",
        bullets: [
          "बाएँ तरफ़ कुल कमाई और दाएँ तरफ़ ग्राहकों से बाकी रकम दिखती है।",
          "एक टैप में 'मेरा हिसाब बोलकर सुनाओ' दबाकर पूरा हिसाब सुनें।",
        ],
        spokenFemale:
          "इस कार्ड पर एक नज़र में दिखता है कि आपने कुल कितना कमाया और किस ग्राहक पर कितना पैसा बाकी है। 'बोलकर सुनाओ' दबाने पर मैं पूरा हिसाब पढ़कर सुनाऊँगी।",
        spokenMale:
          "इस कार्ड पर एक नज़र में दिखता है कि आपने कुल कितना कमाया और किस ग्राहक पर कितना पैसा बाकी है। 'बोलकर सुनाओ' दबाने पर मैं पूरा हिसाब पढ़कर सुनाऊँगी।",
        targetTour: "snapshot",
        tab: "log",
      },
      {
        step: 4,
        title: "बोलकर लिखें — गलती सुधारना भी आसान",
        bullets: [
          "पहले नया ग्राहक जोड़कर देखें: 'अमित जी के घर नया पेंटिंग का काम है, 750 रुपये रोज़'।",
          "काम दर्ज करें: 'आज रमेश जी के यहाँ पूरा दिन काम किया'।",
          "खर्च या एडवांस बताएं: '500 रुपये खर्ची ली और 280 रुपये का ब्रश खरीदा'।",
          "बोलते-बोलते सुधारें: '500 नहीं 600 रुपये' — ऐप सही रकम चुनेगा।",
        ],
        spokenFemale:
          "नीचे इस बड़े माइक को दबाकर बस बोल दें, जैसे 'आज शर्मा जी के घर छह सौ का काम किया'। अगर आप बोलने में सुधार करें कि 'पाँच सौ नहीं छह सौ', तो श्रमवाणी अपने आप सही रकम पकड़ लेगा।",
        spokenMale:
          "नीचे इस बड़े माइक को दबाकर बस बोल दें, जैसे 'आज शर्मा जी के घर छह सौ का काम किया'। अगर आप बोलने में सुधार करें कि 'पाँच सौ नहीं छह सौ', तो श्रमवाणी अपने आप सही रकम पकड़ लेगा।",
        targetTour: "mic",
        tab: "log",
      },
      {
        step: 5,
        title: "डिजिटल वर्क कार्ड और आज की हाज़िरी",
        bullets: [
          "'आज की हाज़िरी' दबाकर इस ग्राहक के लिए आज का पूरा कार्यदिवस दर्ज करें।",
          "काम कार्ड और हाल के काम के रिकॉर्ड देखने के लिए ऊपर के दोनों अनुभागों के बीच बदलें।",
        ],
        spokenFemale:
          "काम कार्ड अनुभाग में हर ग्राहक की दिहाड़ी और बाकी रकम दिखती है। 'आज की हाज़िरी' दबाने से आज का पूरा दिन दर्ज होता है। हाल के काम अनुभाग में दर्ज काम और खर्च देखें।",
        spokenMale:
          "काम कार्ड अनुभाग में हर ग्राहक की दिहाड़ी और बाकी रकम दिखती है। 'आज की हाज़िरी' दबाने से आज का पूरा दिन दर्ज होता है। हाल के काम अनुभाग में दर्ज काम और खर्च देखें।",
        targetTour: "log-work",
        tab: "log",
        subView: "worklog",
      },
      {
        step: 6,
        title: "बकाया वसूली, WhatsApp बिल और UPI QR",
        bullets: [
          "हर ग्राहक का शुद्ध बकाया, एडवांस और सामान का खर्च साफ दिखता है।",
          "एक टैप में विनम्र या पूरा WhatsApp बिल और स्कैन करने वाला UPI QR भेजें।",
        ],
        spokenFemale:
          "अब 'बकाया' टैब में देखिए। यहाँ हर ग्राहक का बचा हुआ पैसा दिखता है। आप एक टैप में WhatsApp पर बिल भेज सकती हैं या ग्राहक को स्कैन करने के लिए अपना UPI QR कोड दिखा सकती हैं।",
        spokenMale:
          "अब 'बकाया' टैब में देखिए। यहाँ हर ग्राहक का बचा हुआ पैसा दिखता है। आप एक टैप में WhatsApp पर बिल भेज सकते हैं या ग्राहक को स्कैन करने के लिए अपना UPI QR कोड दिखा सकते हैं।",
        targetTour: "dues-tab",
        tab: "dues",
      },
      {
        step: 7,
        title: "बैंक लोन और KYC के लिए सत्यापित PDF पासबुक",
        bullets: [
          "महीने भर की पक्की कमाई और काम के दिनों का डिजिटल रिकॉर्ड।",
          "एक क्लिक में PDF पासबुक डाउनलोड करें — बैंक लोन और सरकारी योजनाओं में काम आएगी।",
        ],
        spokenFemale:
          "यहीँ ऊपर आपकी सत्यापित इनकम पासबुक है। इससे आप एक क्लिक में महीने भर की कमाई की PDF पासबुक डाउनलोड कर सकती हैं, जो बैंक लोन और KYC के काम आती है।",
        spokenMale:
          "यहीँ ऊपर आपकी सत्यापित इनकम पासबुक है। इससे आप एक क्लिक में महीने भर की कमाई की PDF पासबुक डाउनलोड कर सकते हैं, जो बैंक लोन और KYC के काम आती है।",
        targetTour: "passbook",
        tab: "dues",
        subView: "passbook",
      },
      {
        step: 8,
        title: "बैंक स्क्रीनशॉट रीडर और लाल UPI धोखाधड़ी कवच",
        bullets: [
          "पेमेंट का स्क्रीनशॉट डालें — पैसा आते ही ग्राहक का खाता अपने आप अपडेट होगा।",
          "फर्जी QR, पिन मांगने या नकली रिफंड की ठगी पर लाल अलर्ट और 1930 हेल्पलाइन तुरंत मिलेगी।",
        ],
        spokenFemale:
          "आखिरी कदम: 'बैंक' टैब। यह डेमो डेटा प्रोटोटाइप को जाँचने के लिए है। इसे चुनें या खाली खाते से शुरुआत करें। पैसे लेने के लिए कभी UPI पिन न डालें।",
        spokenMale:
          "आखिरी कदम: 'बैंक' टैब। यह डेमो डेटा प्रोटोटाइप को जाँचने के लिए है। इसे चुनें या खाली खाते से शुरुआत करें। पैसे लेने के लिए कभी UPI पिन न डालें।",
        targetTour: "bank-upload",
        tab: "bank",
      },
    ],
  },

  hi: {
    ui: {
      tourBtn: "गाइड",
      replayTourBtn: "ऐप टूर देखें",
      skip: "छोड़ें",
      back: "पीछे",
      next: "आगे",
      replayAudio: "फिर सुनें",
      audioOn: "आवाज़ चालू",
      audioOff: "आवाज़ बंद",
      stepOf: "चरण {current} / {total}",
      loadSampleStart: "डेमो डेटा के साथ शुरू करें",
      startFresh: "खाली खाते से शुरुआत करें",
    },
    steps: [
      {
        step: 1,
        title: "नमस्ते! श्रमवाणी में आपका स्वागत है",
        bullets: [
          "आपका बोलकर चलने वाला स्मार्ट बही-खाता और UPI सुरक्षा रक्षक।",
          "लिखने की आवश्यकता नहीं — बस बोलें, काम और पैसे स्वतः दर्ज होंगे।",
          "बिना इंटरनेट (ऑफलाइन) भी चलता है, आपकी अपनी भाषा में।",
        ],
        spokenFemale:
          "नमस्ते! श्रमवाणी में आपका स्वागत है। मैं आपकी डिजिटल बही-खाता साथी हूँ। यहाँ आप बस बोलकर अपना दैनिक कार्य, दिहाड़ी, बकाया और बैंक की सुरक्षा सब संभाल सकती हैं। आइए आठ सरल चरणों में पूरा ऐप समझते हैं।",
        spokenMale:
          "नमस्ते! श्रमवाणी में आपका स्वागत है। मैं आपकी डिजिटल बही-खाता साथी हूँ। यहाँ आप बस बोलकर अपना दैनिक कार्य, दिहाड़ी, बकाया और बैंक की सुरक्षा सब संभाल सकते हैं। आइए आठ सरल चरणों में पूरा ऐप समझते हैं।",
        targetTour: null,
        tab: "log",
      },
      {
        step: 2,
        title: "ऊपरी पट्टी: भाषा, प्रोफ़ाइल और डेमो",
        bullets: [
          "यहाँ से अपनी भाषा, नाम, व्यवसाय और UPI ID कभी भी बदलें।",
          "डेमो बटन इस प्रोटोटाइप और इसकी सुविधाओं को जाँचने के लिए है।",
          "ऊपर ऑनलाइन या ऑफलाइन स्थिति साफ दिखाई देती है।",
        ],
        spokenFemale:
          "ऊपरी पट्टी से आप भाषा, नाम और UPI ID बदल सकती हैं। डेमो बटन इस प्रोटोटाइप और इसकी सुविधाओं को जाँचने के लिए है।",
        spokenMale:
          "ऊपरी पट्टी से आप भाषा, नाम और UPI ID बदल सकते हैं। डेमो बटन इस प्रोटोटाइप और इसकी सुविधाओं को जाँचने के लिए है।",
        targetTour: "topbar",
        tab: "log",
      },
      {
        step: 3,
        title: "एक नज़र में कुल कमाई और बकाया",
        bullets: [
          "कुल कमाई और ग्राहकों से शेष बकाया तुरंत सामने दिखता है।",
          "एक टैप में 'मेरा हिसाब बोलकर सुनाओ' दबाकर पूरा विवरण सुनें।",
        ],
        spokenFemale:
          "इस कार्ड में कुल कमाई और शेष बकाया एक साथ दिखता है। बोलकर सुनाओ बटन दबाने पर मैं पूरा हिसाब पढ़कर सुनाऊँगी।",
        spokenMale:
          "इस कार्ड में कुल कमाई और शेष बकाया एक साथ दिखता है। बोलकर सुनाओ बटन दबाने पर मैं पूरा हिसाब पढ़कर सुनाऊँगी।",
        targetTour: "snapshot",
        tab: "log",
      },
      {
        step: 4,
        title: "बोलकर लिखें और गलती सुधारें",
        bullets: [
          "पहले नया ग्राहक जोड़ें: 'अमित जी के यहाँ नया पेंटिंग का काम, 750 रुपये रोज़'।",
          "काम दर्ज करें: 'आज रमेश जी के यहाँ पूरा दिन काम किया'।",
          "खर्च या अग्रिम बताएं: '500 रुपये खर्ची ली और 280 रुपये का ब्रश खरीदा'।",
          "बोलते-बोलते सुधारें: '500 नहीं 600 रुपये' — ऐप सही रकम चुनेगा।",
        ],
        spokenFemale:
          "नीचे बड़ा माइक बटन दबाकर सामान्य भाषा में बोलें। यदि आप बीच में राशि सुधारती हैं, तो ऐप अपने आप अंतिम सही राशि दर्ज कर लेगा।",
        spokenMale:
          "नीचे बड़ा माइक बटन दबाकर सामान्य भाषा में बोलें। यदि आप बीच में राशि सुधारते हैं, तो ऐप अपने आप अंतिम सही राशि दर्ज कर लेगा।",
        targetTour: "mic",
        tab: "log",
      },
      {
        step: 5,
        title: "डिजिटल वर्क कार्ड और आज की हाज़िरी",
        bullets: [
          "'आज की हाज़िरी' दबाकर इस ग्राहक के लिए आज का पूरा कार्यदिवस दर्ज करें।",
          "काम कार्ड और हाल के काम के रिकॉर्ड देखने के लिए ऊपर के दोनों अनुभागों के बीच बदलें।",
        ],
        spokenFemale:
          "काम कार्ड अनुभाग में हर ग्राहक की दिहाड़ी और बाकी रकम दिखती है। 'आज की हाज़िरी' दबाने से आज का पूरा दिन दर्ज होता है। हाल के काम अनुभाग में दर्ज काम और खर्च देखें।",
        spokenMale:
          "काम कार्ड अनुभाग में हर ग्राहक की दिहाड़ी और बाकी रकम दिखती है। 'आज की हाज़िरी' दबाने से आज का पूरा दिन दर्ज होता है। हाल के काम अनुभाग में दर्ज काम और खर्च देखें।",
        targetTour: "log-work",
        tab: "log",
        subView: "worklog",
      },
      {
        step: 6,
        title: "बकाया सूची, WhatsApp बिल और UPI QR",
        bullets: [
          "हर ग्राहक का शुद्ध बकाया, अग्रिम और सामग्री खर्च अलग दिखता है।",
          "एक टैप में WhatsApp बिल और स्कैन योग्य UPI QR कोड साझा करें।",
        ],
        spokenFemale:
          "बकाया टैब में हर ग्राहक का शेष हिसाब दिखता है। आप एक टैप में WhatsApp पर बिल भेज सकती हैं या UPI QR कोड दिखा सकती हैं।",
        spokenMale:
          "बकाया टैब में हर ग्राहक का शेष हिसाब दिखता है। आप एक टैप में WhatsApp पर बिल भेज सकते हैं या UPI QR कोड दिखा सकते हैं।",
        targetTour: "dues-tab",
        tab: "dues",
      },
      {
        step: 7,
        title: "सत्यापित मासिक PDF आय पासबुक",
        bullets: [
          "मासिक कमाई और कार्यदिवसों का प्रमाणित डिजिटल रिकॉर्ड।",
          "बैंक ऋण और KYC के लिए एक टैप में PDF पासबुक डाउनलोड करें।",
        ],
        spokenFemale:
          "यहीँ आपकी सत्यापित मासिक आय पासबुक है। एक क्लिक में PDF पासबुक डाउनलोड करें, जो बैंक ऋण और KYC के लिए उपयोगी है।",
        spokenMale:
          "यहीँ आपकी सत्यापित मासिक आय पासबुक है। एक क्लिक में PDF पासबुक डाउनलोड करें, जो बैंक ऋण और KYC के लिए उपयोगी है।",
        targetTour: "passbook",
        tab: "dues",
        subView: "passbook",
      },
      {
        step: 8,
        title: "बैंक स्क्रीनशॉट रीडर और लाल UPI सुरक्षा कवच",
        bullets: [
          "पेमेंट स्क्रीनशॉट अपलोड करें और ग्राहक का भुगतान स्वतः मिलान करें।",
          "फर्जी QR, पिन या रिफंड ठगी पर लाल चेतावनी और 1930 हेल्पलाइन तुरंत।",
        ],
        spokenFemale:
          "बैंक टैब में पेमेंट स्क्रीनशॉट डालकर असली भुगतान की जांच करें और धोखाधड़ी से बचें। अब नीचे से सैंपल डेटा या खाली खाते के साथ शुरू करें।",
        spokenMale:
          "बैंक टैब में पेमेंट स्क्रीनशॉट डालकर असली भुगतान की जांच करें और धोखाधड़ी से बचें। अब नीचे से सैंपल डेटा या खाली खाते के साथ शुरू करें।",
        targetTour: "bank-upload",
        tab: "bank",
      },
    ],
  },

  en: {
    ui: {
      tourBtn: "Tour",
      replayTourBtn: "View App Tour",
      skip: "Skip",
      back: "Back",
      next: "Next",
      replayAudio: "Replay",
      audioOn: "Voice On",
      audioOff: "Voice Off",
      stepOf: "Step {current} / {total}",
      loadSampleStart: "Start with Demo Data",
      startFresh: "Start with an Empty Account",
    },
    steps: [
      {
        step: 1,
        title: "Welcome to ShramVani",
        bullets: [
          "Your voice-first Digital Bahi-Khata and UPI Safety Guardian.",
          "Zero typing needed — just speak naturally to log work, advances, and payments.",
          "Works offline too, in 10 Indian languages.",
        ],
        spokenFemale:
          "Welcome to ShramVani, your voice-first digital Bahi-Khata and UPI safety guardian. You can log daily work, track pending dues, generate PDF income passbooks, and spot UPI scams just by speaking. Let's take a quick 8-step tour.",
        spokenMale:
          "Welcome to ShramVani, your voice-first digital Bahi-Khata and UPI safety guardian. You can log daily work, track pending dues, generate PDF income passbooks, and spot UPI scams just by speaking. Let's take a quick 8-step tour.",
        targetTour: null,
        tab: "log",
      },
      {
        step: 2,
        title: "Top Bar: Language, Profile & Large Text",
        bullets: [
          "Switch languages, set your worker profile & UPI ID anytime.",
          "Check your connection status or open Demo scenarios to explore this prototype.",
        ],
        spokenFemale:
          "At the top bar, you can switch between 10 Indian languages, update your worker profile and UPI ID, and open Demo scenarios to explore this prototype.",
        spokenMale:
          "At the top bar, you can switch between 10 Indian languages, update your worker profile and UPI ID, and open Demo scenarios to explore this prototype.",
        targetTour: "topbar",
        tab: "log",
      },
      {
        step: 3,
        title: "Glanceable Earnings & Pending Snapshot",
        bullets: [
          "See your Total Earned and Total Pending Dues at a glance.",
          "Tap 'Speak Balance' for an instant audio summary in your language.",
        ],
        spokenFemale:
          "This snapshot card shows your total earnings and pending dues at a glance. Tap Speak Balance anytime to hear your account summary read aloud.",
        spokenMale:
          "This snapshot card shows your total earnings and pending dues at a glance. Tap Speak Balance anytime to hear your account summary read aloud.",
        targetTour: "snapshot",
        tab: "log",
      },
      {
        step: 4,
        title: "Voice-First Mic & Smart Self-Correction",
        bullets: [
          "Start by adding a client: 'New painting work at Amit ji's, 750 rupees per day.'",
          "Log work: 'I worked a full day at Ramesh ji's today.'",
          "Record an advance or expense: 'Took 500 rupees advance and bought a brush for 280.'",
          "Correct yourself while speaking: 'Not 500, 600 rupees' — the app uses the corrected amount.",
        ],
        spokenFemale:
          "Tap the big microphone button and speak naturally. Even if you correct yourself mid-sentence, like 'not 500, 600 rupees', ShramVani automatically captures the final corrected amount.",
        spokenMale:
          "Tap the big microphone button and speak naturally. Even if you correct yourself mid-sentence, like 'not 500, 600 rupees', ShramVani automatically captures the final corrected amount.",
        targetTour: "mic",
        tab: "log",
      },
      {
        step: 5,
        title: "Digital Work Cards & Today's Attendance",
        bullets: [
          "Tap 'Today's Attendance' to record one full workday for that client today.",
          "Switch between Work Cards and Recent Logs to see cards or recorded work and expenses.",
        ],
        spokenFemale:
          "Each Work Card shows the client's daily rate and pending amount. Tap 'Today's Attendance' to record a full day, or switch to Recent Logs to review recorded work and expenses.",
        spokenMale:
          "Each Work Card shows the client's daily rate and pending amount. Tap 'Today's Attendance' to record a full day, or switch to Recent Logs to review recorded work and expenses.",
        targetTour: "log-work",
        tab: "log",
        subView: "worklog",
      },
      {
        step: 6,
        title: "Pending Dues, WhatsApp Bills & UPI QR",
        bullets: [
          "See exact net pending per client after advances and parts.",
          "Send Polite or Detailed WhatsApp reminders and show a scannable UPI QR bill.",
        ],
        spokenFemale:
          "In the Dues tab, you can track exact pending balances per client, share polite or detailed WhatsApp bills, and display a scannable UPI QR code for instant payment.",
        spokenMale:
          "In the Dues tab, you can track exact pending balances per client, share polite or detailed WhatsApp bills, and display a scannable UPI QR code for instant payment.",
        targetTour: "dues-tab",
        tab: "dues",
      },
      {
        step: 7,
        title: "Verified Monthly PDF Income Passbook",
        bullets: [
          "Download a verified monthly PDF Income Passbook in one tap.",
          "Useful for bank loans, KYC, and formal credit proof.",
        ],
        spokenFemale:
          "Right here is your Verified Income Passbook. Download a clean monthly PDF summary in one tap for bank loans, KYC, and credit verification.",
        spokenMale:
          "Right here is your Verified Income Passbook. Download a clean monthly PDF summary in one tap for bank loans, KYC, and credit verification.",
        targetTour: "passbook",
        tab: "dues",
        subView: "passbook",
      },
      {
        step: 8,
        title: "Bank Screenshot Reader & UPI Scam Shield",
        bullets: [
          "Upload any payment screenshot to auto-match client credits.",
          "Catches fake QR, PIN, and refund scams with a Red Alert & 1930 Cyber Helpline.",
        ],
        spokenFemale:
          "Demo data is provided to help you test this prototype. Choose it to explore the app, or start with an empty account. Never enter your UPI PIN to receive money.",
        spokenMale:
          "Demo data is provided to help you test this prototype. Choose it to explore the app, or start with an empty account. Never enter your UPI PIN to receive money.",
        targetTour: "bank-upload",
        tab: "bank",
      },
    ],
  },

  ta: {
    ui: {
      tourBtn: "வழிகாட்டி",
      replayTourBtn: "ஆப் சுற்றுலாவைப் பாருங்கள்",
      skip: "தவிர்",
      back: "பின்",
      next: "அடுத்து",
      replayAudio: "மீண்டும் கேள்",
      audioOn: "குரல் ஆன்",
      audioOff: "குரல் ஆஃப்",
      stepOf: "படி {current} / {total}",
      loadSampleStart: "டெமோ தரவுடன் தொடங்கு",
      startFresh: "காலிக் கணக்குடன் தொடங்கு",
    },
    steps: [
      {
        step: 1,
        title: "வணக்கம்! ஷ்ரம்வாணிக்கு வரவேற்கிறோம்",
        bullets: [
          "உங்கள் குரல் வழி டிஜிட்டல் கணக்குப் புத்தகம் மற்றும் UPI பாதுகாப்பு.",
          "டைப் செய்யத் தேவையில்லை — பேசினால் போதும், வேலை தானாகப் பதிவாகும்.",
          "இணையம் இல்லாமலும் உங்கள் தமிழில் இயங்கும்.",
        ],
        spokenFemale:
          "வணக்கம்! ஷ்ரம்வாணிக்கு வரவேற்கிறோம். இது உங்கள் குரல் வழி டிஜிட்டல் கணக்குப் புத்தகம். எட்டு எளிய படிகளில் முழு செயலியையும் பார்க்கலாம்.",
        spokenMale:
          "வணக்கம்! ஷ்ரம்வாணிக்கு வரவேற்கிறோம். இது உங்கள் குரல் வழி டிஜிட்டல் கணக்குப் புத்தகம். எட்டு எளிய படிகளில் முழு செயலியையும் பார்க்கலாம்.",
        targetTour: null,
        tab: "log",
      },
      {
        step: 2,
        title: "மேல் பட்டி: மொழி, சுயவிவரம் & பெரிய எழுத்து",
        bullets: [
          "மொழி, பெயர் மற்றும் UPI ID-ஐ எப்போது வேண்டுமானாலும் மாற்றலாம்.",
          "டெமோ இந்த முன்மாதிரி செயலியையும் அதன் அம்சங்களையும் சோதிக்க மட்டுமே.",
        ],
        spokenFemale:
          "மேல் பட்டியில் மொழி, உங்கள் பெயர் மற்றும் UPI ID ஆகியவற்றை மாற்றலாம். டெமோ இந்த முன்மாதிரி செயலியையும் அதன் அம்சங்களையும் சோதிக்க மட்டுமே.",
        spokenMale:
          "மேல் பட்டியில் மொழி, உங்கள் பெயர் மற்றும் UPI ID ஆகியவற்றை மாற்றலாம். டெமோ இந்த முன்மாதிரி செயலியையும் அதன் அம்சங்களையும் சோதிக்க மட்டுமே.",
        targetTour: "topbar",
        tab: "log",
      },
      {
        step: 3,
        title: "வருமானம் & நிலுவைத் தொகை சுருக்கம்",
        bullets: [
          "மொத்த வருமானமும் வாடிக்கையாளர் பாக்கியும் ஒரே பார்வையில்.",
          "ஒரே தட்டில் உங்கள் கணக்கை குரலில் கேட்கலாம்.",
        ],
        spokenFemale:
          "இந்த அட்டையில் உங்கள் மொத்த வருமானம் மற்றும் வர வேண்டிய பாக்கி உடனடியாகத் தெரியும்.",
        spokenMale:
          "இந்த அட்டையில் உங்கள் மொத்த வருமானம் மற்றும் வர வேண்டிய பாக்கி உடனடியாகத் தெரியும்.",
        targetTour: "snapshot",
        tab: "log",
      },
      {
        step: 4,
        title: "பேசிப் பதிவு செய்யுங்கள்",
        bullets: [
          "முதலில் புதிய வாடிக்கையாளரைச் சேர்க்கவும்: 'அமித் ஜியிடம் புதிய பெயிண்டிங் வேலை, தினம் 750 ரூபாய்'.",
          "வேலையைப் பதிவு செய்யுங்கள்: 'இன்று ரமேஷ் ஜியிடம் முழு நாள் வேலை செய்தேன்'.",
          "முன்பணம் அல்லது செலவைச் சொல்லுங்கள்: '500 ரூபாய் முன்பணம் வாங்கி, 280 ரூபாய்க்கு பிரஷ் வாங்கினேன்'.",
          "பேசும்போதே திருத்துங்கள்: '500 இல்லை, 600 ரூபாய்' — சரியான தொகை பதிவு செய்யப்படும்.",
        ],
        spokenFemale:
          "கீழே உள்ள மைக் பட்டனை அழுத்தி இயல்பாகப் பேசுங்கள். பேசும்போது தொகையைத் திருத்தினாலும் ஷ்ரம்வாணி சரியானதைப் பதிவு செய்யும்.",
        spokenMale:
          "கீழே உள்ள மைக் பட்டனை அழுத்தி இயல்பாகப் பேசுங்கள். பேசும்போது தொகையைத் திருத்தினாலும் ஷ்ரம்வாணி சரியானதைப் பதிவு செய்யும்.",
        targetTour: "mic",
        tab: "log",
      },
      {
        step: 5,
        title: "டிஜிட்டல் வேலை அட்டைகள் & இன்றைய வருகை",
        bullets: [
          "'இன்றைய வருகை' என்பதைத் தட்டி இன்றைய முழு வேலை நாளைப் பதிவு செய்யுங்கள்.",
          "வேலை அட்டைகள் மற்றும் சமீபத்திய பதிவுகள் பகுதிகளுக்கு இடையே மாறிப் பாருங்கள்.",
        ],
        spokenFemale:
          "ஒவ்வொரு வேலை அட்டையிலும் தினக்கூலி மற்றும் நிலுவைத் தொகை தெரியும். 'இன்றைய வருகை' என்பதைத் தட்டி இன்றைய முழு நாளைப் பதிவு செய்யுங்கள்.",
        spokenMale:
          "ஒவ்வொரு வேலை அட்டையிலும் தினக்கூலி மற்றும் நிலுவைத் தொகை தெரியும். 'இன்றைய வருகை' என்பதைத் தட்டி இன்றைய முழு நாளைப் பதிவு செய்யுங்கள்.",
        targetTour: "log-work",
        tab: "log",
        subView: "worklog",
      },
      {
        step: 6,
        title: "பாக்கி, WhatsApp பில் & UPI QR",
        bullets: [
          "ஒவ்வொரு வாடிக்கையாளரின் நிகர பாக்கித் தொகை.",
          "WhatsApp பில் மற்றும் ஸ்கேன் செய்யக்கூடிய UPI QR அனுப்பலாம்.",
        ],
        spokenFemale:
          "பாக்கி பகுதியில் வாடிக்கையாளர்களின் நிலுவைத் தொகையைப் பார்த்து, WhatsApp பில் மற்றும் UPI QR அனுப்பலாம்.",
        spokenMale:
          "பாக்கி பகுதியில் வாடிக்கையாளர்களின் நிலுவைத் தொகையைப் பார்த்து, WhatsApp பில் மற்றும் UPI QR அனுப்பலாம்.",
        targetTour: "dues-tab",
        tab: "dues",
      },
      {
        step: 7,
        title: "சரிபார்க்கப்பட்ட PDF வருமான பாஸ்புக்",
        bullets: [
          "வங்கி கடன் மற்றும் KYC-க்கு மாதாந்திர PDF பாஸ்புக் பதிவிறக்கவும்.",
        ],
        spokenFemale:
          "வங்கி கடன் மற்றும் KYC தேவைக்காக உங்கள் மாதாந்திர PDF வருமான பாஸ்புக்கை ஒரே தட்டில் பதிவிறக்கம் செய்யலாம்.",
        spokenMale:
          "வங்கி கடன் மற்றும் KYC தேவைக்காக உங்கள் மாதாந்திர PDF வருமான பாஸ்புக்கை ஒரே தட்டில் பதிவிறக்கம் செய்யலாம்.",
        targetTour: "passbook",
        tab: "dues",
        subView: "passbook",
      },
      {
        step: 8,
        title: "வங்கி ஸ்கிரீன்ஷாட் & UPI மோசடி பாதுகாப்பு",
        bullets: [
          "பணம் வந்த ஸ்கிரீன்ஷாட்டைப் பதிவேற்றி கணக்கை இணைக்கவும்.",
          "போலி QR மற்றும் PIN மோசடிகளுக்கு சிவப்பு எச்சரிக்கை & 1930 உதவி எண்.",
        ],
        spokenFemale:
          "வங்கிப் பகுதியில் ஸ்கிரீன்ஷாட் பதிவேற்றி பணம் வந்ததை உறுதி செய்யவும், மோசடிகளிலிருந்து பாதுகாப்பாக இருக்கவும். கீழே மாதிரி தரவுடன் தொடங்கலாமா அல்லது புதிதாகத் தொடங்கலாமா என்பதைத் தேர்ந்தெடுக்கவும்.",
        spokenMale:
          "வங்கிப் பகுதியில் ஸ்கிரீன்ஷாட் பதிவேற்றி பணம் வந்ததை உறுதி செய்யவும், மோசடிகளிலிருந்து பாதுகாப்பாக இருக்கவும். கீழே மாதிரி தரவுடன் தொடங்கலாமா அல்லது புதிதாகத் தொடங்கலாமா என்பதைத் தேர்ந்தெடுக்கவும்.",
        targetTour: "bank-upload",
        tab: "bank",
      },
    ],
  },

  te: {
    ui: {
      tourBtn: "గైడ్",
      replayTourBtn: "యాప్ టూర్ చూడండి",
      skip: "దాటవేయి",
      back: "వెనుకకు",
      next: "తర్వాత",
      replayAudio: "మళ్ళీ వినండి",
      audioOn: "వాయిస్ ఆన్",
      audioOff: "వాయిస్ ఆఫ్",
      stepOf: "దశ {current} / {total}",
      loadSampleStart: "డెమో డేటాతో ప్రారంభించండి",
      startFresh: "ఖాళీ ఖాతాతో ప్రారంభించండి",
    },
    steps: [
      {
        step: 1,
        title: "నమస్తే! శ్రమ్‌వాణికి స్వాగతం",
        bullets: [
          "మీ వాయిస్-ఫస్ట్ డిజిటల్ ఖాతా పుస్తకం మరియు UPI భద్రతా రక్షకుడు.",
          "టైప్ చేయాల్సిన అవసరం లేదు — మాట్లాడితే చాలు, పని నమోదవుతుంది.",
          "ఇంటర్నెట్ లేకుండా కూడా మీ తెలుగులో పనిచేస్తుంది.",
        ],
        spokenFemale:
          "నమస్తే! శ్రమ్‌వాణికి స్వాగతం. ఇది మీ డిజిటల్ ఖాతా పుస్తకం. ఎనిమిది సులభమైన దశల్లో యాప్‌ను చూద్దాం.",
        spokenMale:
          "నమస్తే! శ్రమ్‌వాణికి స్వాగతం. ఇది మీ డిజిటల్ ఖాతా పుస్తకం. ఎనిమిది సులభమైన దశల్లో యాప్‌ను చూద్దాం.",
        targetTour: null,
        tab: "log",
      },
      {
        step: 2,
        title: "పై బార్: భాష, ప్రొఫైల్ & డెమో",
        bullets: [
          "భాష, పేరు మరియు UPI ID ఎప్పుడైనా మార్చుకోండి.",
          "డెమో ఈ నమూనా యాప్‌ను, దాని లక్షణాలను పరీక్షించడానికి మాత్రమే.",
        ],
        spokenFemale:
          "పై బార్ నుండి భాష, మీ పేరు మరియు UPI ID మార్చుకోవచ్చు. డెమో ఈ నమూనా యాప్‌ను, దాని లక్షణాలను పరీక్షించడానికి మాత్రమే.",
        spokenMale:
          "పై బార్ నుండి భాష, మీ పేరు మరియు UPI ID మార్చుకోవచ్చు. డెమో ఈ నమూనా యాప్‌ను, దాని లక్షణాలను పరీక్షించడానికి మాత్రమే.",
        targetTour: "topbar",
        tab: "log",
      },
      {
        step: 3,
        title: "సంపాదన & బాకీ సారాంశం",
        bullets: [
          "మొత్తం సంపాదన మరియు రావలసిన బాకీ ఒకే చూపులో.",
          "ఒక్క ట్యాప్‌తో మీ ఖాతా వివరాలను వాయిస్‌లో వినండి.",
        ],
        spokenFemale:
          "ఈ కార్డులో మీ మొత్తం సంపాదన మరియు కస్టమర్ల బాకీ స్పష్టంగా కనిపిస్తాయి.",
        spokenMale:
          "ఈ కార్డులో మీ మొత్తం సంపాదన మరియు కస్టమర్ల బాకీ స్పష్టంగా కనిపిస్తాయి.",
        targetTour: "snapshot",
        tab: "log",
      },
      {
        step: 4,
        title: "మాట్లాడి నమోదు చేయండి",
        bullets: [
          "ముందుగా కొత్త క్లయింట్\u200cను జోడించండి: 'అమిత్ జి దగ్గర కొత్త పెయింటింగ్ పని, రోజుకు 750 రూపాయలు'.",
          "పనిని నమోదు చేయండి: 'ఈరోజు రమేష్ జి దగ్గర పూర్తి రోజు పని చేశాను'.",
          "అడ్వాన్స్ లేదా ఖర్చు చెప్పండి: '500 రూపాయలు అడ్వాన్స్ తీసుకుని, 280 రూపాయలకు బ్రష్ కొన్నాను'.",
          "మాట్లాడుతూనే సరిచేయండి: '500 కాదు, 600 రూపాయలు' — సరైన మొత్తమే నమోదవుతుంది.",
        ],
        spokenFemale:
          "మైక్ బటన్ నొక్కి సహజంగా మాట్లాడండి. మధ్యలో మీరు మొత్తాన్ని మార్చి చెప్పినా యాప్ సరైన విలువను నమోదు చేస్తుంది.",
        spokenMale:
          "మైక్ బటన్ నొక్కి సహజంగా మాట్లాడండి. మధ్యలో మీరు మొత్తాన్ని మార్చి చెప్పినా యాప్ సరైన విలువను నమోదు చేస్తుంది.",
        targetTour: "mic",
        tab: "log",
      },
      {
        step: 5,
        title: "డిజిటల్ వర్క్ కార్డులు & నేటి హాజరు",
        bullets: [
          "'నేటి హాజరు' నొక్కి ఈ కస్టమర్‌కు ఈరోజు పూర్తి పనిదినాన్ని నమోదు చేయండి.",
          "కార్డులు, నమోదు చేసిన పని మరియు ఖర్చులు చూడటానికి రెండు విభాగాల మధ్య మారండి.",
        ],
        spokenFemale:
          "ప్రతి వర్క్ కార్డులో రోజువారీ కూలీ, రావాల్సిన మొత్తం కనిపిస్తాయి. 'నేటి హాజరు' నొక్కి ఈరోజు పూర్తి పనిదినాన్ని నమోదు చేయండి.",
        spokenMale:
          "ప్రతి వర్క్ కార్డులో రోజువారీ కూలీ, రావాల్సిన మొత్తం కనిపిస్తాయి. 'నేటి హాజరు' నొక్కి ఈరోజు పూర్తి పనిదినాన్ని నమోదు చేయండి.",
        targetTour: "log-work",
        tab: "log",
        subView: "worklog",
      },
      {
        step: 6,
        title: "బాకీలు, WhatsApp బిల్లు & UPI QR",
        bullets: [
          "ప్రతి కస్టమర్ నికర బాకీ వివరాలు.",
          "ఒక్క ట్యాప్‌లో WhatsApp బిల్లు మరియు స్కాన్ చేసే UPI QR పంపండి.",
        ],
        spokenFemale:
          "బాకీలు ట్యాబ్‌లో ప్రతి కస్టమర్ బాకీ చూసి, WhatsApp బిల్లు మరియు UPI QR కోడ్ పంపవచ్చు.",
        spokenMale:
          "బాకీలు ట్యాబ్‌లో ప్రతి కస్టమర్ బాకీ చూసి, WhatsApp బిల్లు మరియు UPI QR కోడ్ పంపవచ్చు.",
        targetTour: "dues-tab",
        tab: "dues",
      },
      {
        step: 7,
        title: "ధృవీకరించబడిన PDF ఆదాయ పాస్‌బుక్",
        bullets: [
          "బ్యాంకు లోన్ & KYC కోసం నెలవారీ PDF పాస్‌బుక్ డౌన్‌లోడ్ చేయండి.",
        ],
        spokenFemale:
          "బ్యాంకు లోన్ మరియు KYC కోసం మీ నెలవారీ PDF ఆదాయ పాస్‌బుక్‌ను ఒక్క ట్యాప్‌లో డౌన్‌లోడ్ చేసుకోండి.",
        spokenMale:
          "బ్యాంకు లోన్ మరియు KYC కోసం మీ నెలవారీ PDF ఆదాయ పాస్‌బుక్‌ను ఒక్క ట్యాప్‌లో డౌన్‌లోడ్ చేసుకోండి.",
        targetTour: "passbook",
        tab: "dues",
        subView: "passbook",
      },
      {
        step: 8,
        title: "బ్యాంక్ స్క్రీన్‌షాట్ & UPI మోసాల రక్షణ",
        bullets: [
          "పేమెంట్ స్క్రీన్‌షాట్ అప్‌లోడ్ చేసి ఖాతాతో ఆటో-మ్యాచ్ చేయండి.",
          "నకిలీ QR, PIN మోసాలపై రెడ్ అలర్ట్ మరియు 1930 హెల్ప్‌లైన్.",
        ],
        spokenFemale:
          "బ్యాంక్ ట్యాబ్‌లో పేమెంట్ స్క్రీన్‌షాట్ వేసి నిజమైన చెల్లింపును తనిఖీ చేయండి మరియు మోసాల నుండి రక్షణ పొందండి.",
        spokenMale:
          "బ్యాంక్ ట్యాబ్‌లో పేమెంట్ స్క్రీన్‌షాట్ వేసి నిజమైన చెల్లింపును తనిఖీ చేయండి మరియు మోసాల నుండి రక్షణ పొందండి.",
        targetTour: "bank-upload",
        tab: "bank",
      },
    ],
  },

  mr: {
    ui: {
      tourBtn: "गाईड",
      replayTourBtn: "अॅप टूर पहा",
      skip: "वगळा",
      back: "मागे",
      next: "पुढे",
      replayAudio: "पुन्हा ऐका",
      audioOn: "आवाज चालू",
      audioOff: "आवाज बंद",
      stepOf: "पायरी {current} / {total}",
      loadSampleStart: "डेमो डेटासह सुरू करा",
      startFresh: "नवीन खात्याने सुरू करा",
    },
    steps: [
      {
        step: 1,
        title: "नमस्कार! श्रमवाणी मध्ये आपले स्वागत आहे",
        bullets: [
          "तुमचे बोलून चालणारे डिजिटल खातेवही आणि UPI सुरक्षा कवच.",
          "लिहिण्याची गरज नाही — फक्त बोला, काम आणि पैसे आपोआप नोंदवले जातील.",
          "इंटरनेटशिवाय (ऑफलाइन) देखील तुमच्या मराठीत चालते.",
        ],
        spokenFemale:
          "नमस्कार! श्रमवाणी मध्ये आपले स्वागत आहे. मी तुमची डिजिटल खातेवही साथी आहे. आठ सोप्या पायऱ्यांमध्ये संपूर्ण अॅप पाहूया.",
        spokenMale:
          "नमस्कार! श्रमवाणी मध्ये आपले स्वागत आहे. मी तुमची डिजिटल खातेवही साथी आहे. आठ सोप्या पायऱ्यांमध्ये संपूर्ण अॅप पाहूया.",
        targetTour: null,
        tab: "log",
      },
      {
        step: 2,
        title: "वरची पट्टी: भाषा, प्रोफाइल आणि मोठे अक्षर",
        bullets: [
          "भाषा, नाव आणि UPI ID कधीही बदला.",
          "डेमो फक्त या प्रोटोटाइपची आणि त्यातील सुविधांची चाचणी घेण्यासाठी आहे.",
        ],
        spokenFemale:
          "वरच्या पट्टीवरून तुम्ही भाषा, नाव आणि UPI ID बदलू शकता. डेमो फक्त या प्रोटोटाइपची आणि त्यातील सुविधांची चाचणी घेण्यासाठी आहे.",
        spokenMale:
          "वरच्या पट्टीवरून तुम्ही भाषा, नाव आणि UPI ID बदलू शकता. डेमो फक्त या प्रोटोटाइपची आणि त्यातील सुविधांची चाचणी घेण्यासाठी आहे.",
        targetTour: "topbar",
        tab: "log",
      },
      {
        step: 3,
        title: "एका नजरेत कमाई आणि बाकी",
        bullets: [
          "एकूण कमाई आणि ग्राहकांकडून येणे असलेली बाकी लगेच दिसते.",
          "एका टॅपमध्ये 'बोलून ऐकवा' दाबून हिशोब ऐका.",
        ],
        spokenFemale:
          "या कार्डवर तुमची एकूण कमाई आणि येणे असलेली बाकी एका नजरेत दिसते.",
        spokenMale:
          "या कार्डवर तुमची एकूण कमाई आणि येणे असलेली बाकी एका नजरेत दिसते.",
        targetTour: "snapshot",
        tab: "log",
      },
      {
        step: 4,
        title: "बोलून नोंदवा आणि दुरुस्ती करा",
        bullets: [
          "आधी नवीन ग्राहक जोडा: 'अमितजींकडे नवीन रंगकाम, रोज 750 रुपये'.",
          "काम नोंदवा: 'आज रमेशजींकडे पूर्ण दिवस काम केले'.",
          "उचल किंवा खर्च सांगा: '500 रुपये उचल घेतली आणि 280 रुपयांचा ब्रश घेतला'.",
          "बोलताना दुरुस्ती करा: '500 नाही, 600 रुपये' — योग्य रक्कम नोंदवली जाईल.",
        ],
        spokenFemale:
          "खालील माइक दाबून सहज बोला. बोलताना रक्कम दुरुस्त केली तरी श्रमवाणी योग्य रक्कम नोंदवते.",
        spokenMale:
          "खालील माइक दाबून सहज बोला. बोलताना रक्कम दुरुस्त केली तरी श्रमवाणी योग्य रक्कम नोंदवते.",
        targetTour: "mic",
        tab: "log",
      },
      {
        step: 5,
        title: "डिजिटल वर्क कार्ड आणि आजची हजेरी",
        bullets: [
          "'आजची हजेरी' दाबून या ग्राहकासाठी आजचा पूर्ण कामाचा दिवस नोंदवा.",
          "कार्ड आणि नोंदवलेले काम व खर्च पाहण्यासाठी दोन्ही विभागांमध्ये बदला.",
        ],
        spokenFemale:
          "प्रत्येक वर्क कार्डवर रोजची मजुरी आणि बाकी रक्कम दिसते. 'आजची हजेरी' दाबून आजचा पूर्ण दिवस नोंदवा.",
        spokenMale:
          "प्रत्येक वर्क कार्डवर रोजची मजुरी आणि बाकी रक्कम दिसते. 'आजची हजेरी' दाबून आजचा पूर्ण दिवस नोंदवा.",
        targetTour: "log-work",
        tab: "log",
        subView: "worklog",
      },
      {
        step: 6,
        title: "बाकी यादी, WhatsApp बिल आणि UPI QR",
        bullets: [
          "प्रत्येक ग्राहकाची निव्वळ बाकी.",
          "एका टॅपमध्ये WhatsApp बिल आणि स्कॅन करणारा UPI QR पाठवा.",
        ],
        spokenFemale:
          "बाकी टॅबमध्ये ग्राहकांची येणे बाकी पाहून WhatsApp बिल आणि UPI QR कोड पाठवता येतो.",
        spokenMale:
          "बाकी टॅबमध्ये ग्राहकांची येणे बाकी पाहून WhatsApp बिल आणि UPI QR कोड पाठवता येतो.",
        targetTour: "dues-tab",
        tab: "dues",
      },
      {
        step: 7,
        title: "प्रमाणित मासिक PDF उत्पन्न पासबुक",
        bullets: [
          "बँक कर्ज आणि KYC साठी मासिक PDF पासबुक डाउनलोड करा.",
        ],
        spokenFemale:
          "बँक कर्ज आणि KYC साठी तुमचे मासिक PDF उत्पन्न पासबुक एका टॅपमध्ये डाउनलोड करा.",
        spokenMale:
          "बँक कर्ज आणि KYC साठी तुमचे मासिक PDF उत्पन्न पासबुक एका टॅपमध्ये डाउनलोड करा.",
        targetTour: "passbook",
        tab: "dues",
        subView: "passbook",
      },
      {
        step: 8,
        title: "बँक स्क्रीनशॉट रीडर आणि UPI फसवणूक कवच",
        bullets: [
          "पेमेंट स्क्रीनशॉट अपलोड करा आणि ग्राहकाचे पैसे जुळवा.",
          "बनावट QR किंवा PIN फसवणुकीवर लाल इशारा आणि 1930 हेल्पलाइन.",
        ],
        spokenFemale:
          "बँक टॅबमध्ये पेमेंट स्क्रीनशॉट तपासून फसवणुकीपासून सुरक्षित राहा. खालील बटणावरून नमुना डेटासह किंवा रिकाम्या खात्यासह सुरू करा.",
        spokenMale:
          "बँक टॅबमध्ये पेमेंट स्क्रीनशॉट तपासून फसवणुकीपासून सुरक्षित राहा. खालील बटणावरून नमुना डेटासह किंवा रिकाम्या खात्यासह सुरू करा.",
        targetTour: "bank-upload",
        tab: "bank",
      },
    ],
  },

  kn: {
    ui: {
      tourBtn: "ಮಾರ್ಗದರ್ಶಿ",
      replayTourBtn: "ಆ್ಯಪ್ ಟೂರ್ ನೋಡಿ",
      skip: "ಬಿಟ್ಟುಬಿಡಿ",
      back: "ಹಿಂದೆ",
      next: "ಮುಂದೆ",
      replayAudio: "ಮತ್ತೆ ಕೇಳಿ",
      audioOn: "ಧ್ವನಿ ಆನ್",
      audioOff: "ಧ್ವನಿ ಆಫ್",
      stepOf: "ಹಂತ {current} / {total}",
      loadSampleStart: "ಡೆಮೋ ಡೇಟಾದೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಿ",
      startFresh: "ಹೊಸ ಖಾತೆಯೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಿ",
    },
    steps: [
      {
        step: 1,
        title: "ನಮಸ್ಕಾರ! ಶ್ರಮ್‌ವಾಣಿಗೆ ಸ್ವಾಗತ",
        bullets: [
          "ನಿಮ್ಮ ಧ್ವನಿ-ಆಧಾರಿತ ಡಿಜಿಟಲ್ ಖಾತೆ ಪುಸ್ತಕ ಮತ್ತು UPI ಸುರಕ್ಷತಾ ಕವಚ.",
          "ಟೈಪ್ ಮಾಡುವ ಅಗತ್ಯವಿಲ್ಲ — ಮಾತನಾಡಿದರೆ ಸಾಕು, ಕೆಲಸ ದಾಖಲಾಗುತ್ತದೆ.",
          "ಇಂಟರ್ನೆಟ್ ಇಲ್ಲದೆಯೂ ನಿಮ್ಮ ಕನ್ನಡದಲ್ಲಿ ಕೆಲಸ ಮಾಡುತ್ತದೆ.",
        ],
        spokenFemale:
          "ನಮಸ್ಕಾರ! ಶ್ರಮ್‌ವಾಣಿಗೆ ಸ್ವಾಗತ. ಎಂಟು ಸರಳ ಹಂತಗಳಲ್ಲಿ ಇಡೀ ಆ್ಯಪ್ ಅನ್ನು ನೋಡೋಣ.",
        spokenMale:
          "ನಮಸ್ಕಾರ! ಶ್ರಮ್‌ವಾಣಿಗೆ ಸ್ವಾಗತ. ಎಂಟು ಸರಳ ಹಂತಗಳಲ್ಲಿ ಇಡೀ ಆ್ಯಪ್ ಅನ್ನು ನೋಡೋಣ.",
        targetTour: null,
        tab: "log",
      },
      {
        step: 2,
        title: "ಮೇಲಿನ ಪಟ್ಟಿ: ಭಾಷೆ, ಪ್ರೊಫೈಲ್ & ದೊಡ್ಡ ಅಕ್ಷರ",
        bullets: [
          "ಭಾಷೆ, ಹೆಸರು ಮತ್ತು UPI ID ಅನ್ನು ಯಾವಾಗ ಬೇಕಾದರೂ ಬದಲಿಸಿ.",
          "ಡೆಮೋ ಈ ಮಾದರಿ ಆ್ಯಪ್ ಮತ್ತು ಅದರ ವೈಶಿಷ್ಟ್ಯಗಳನ್ನು ಪರೀಕ್ಷಿಸಲು ಮಾತ್ರ.",
        ],
        spokenFemale:
          "ಮೇಲಿನ ಪಟ್ಟಿಯಿಂದ ಭಾಷೆ, ಹೆಸರು ಮತ್ತು UPI ID ಬದಲಾಯಿಸಬಹುದು. ಡೆಮೋ ಈ ಮಾದರಿ ಆ್ಯಪ್ ಮತ್ತು ಅದರ ವೈಶಿಷ್ಟ್ಯಗಳನ್ನು ಪರೀಕ್ಷಿಸಲು ಮಾತ್ರ.",
        spokenMale:
          "ಮೇಲಿನ ಪಟ್ಟಿಯಿಂದ ಭಾಷೆ, ಹೆಸರು ಮತ್ತು UPI ID ಬದಲಾಯಿಸಬಹುದು. ಡೆಮೋ ಈ ಮಾದರಿ ಆ್ಯಪ್ ಮತ್ತು ಅದರ ವೈಶಿಷ್ಟ್ಯಗಳನ್ನು ಪರೀಕ್ಷಿಸಲು ಮಾತ್ರ.",
        targetTour: "topbar",
        tab: "log",
      },
      {
        step: 3,
        title: "ಗಳಿಕೆ & ಬಾಕಿ ಸಾರಾಂಶ",
        bullets: [
          "ಒಟ್ಟು ಗಳಿಕೆ ಮತ್ತು ಬರಬೇಕಾದ ಬಾಕಿ ಒಂದೇ ನೋಟದಲ್ಲಿ.",
          "ಒಂದೇ ಟ್ಯಾಪ್‌ನಲ್ಲಿ ಧ್ವನಿ ಮೂಲಕ ಲೆಕ್ಕ ಕೇಳಿ.",
        ],
        spokenFemale:
          "ಈ ಕಾರ್ಡ್‌ನಲ್ಲಿ ನಿಮ್ಮ ಒಟ್ಟು ಗಳಿಕೆ ಮತ್ತು ಬಾಕಿ ಹಣ ಸ್ಪಷ್ಟವಾಗಿ ಕಾಣಿಸುತ್ತದೆ.",
        spokenMale:
          "ಈ ಕಾರ್ಡ್‌ನಲ್ಲಿ ನಿಮ್ಮ ಒಟ್ಟು ಗಳಿಕೆ ಮತ್ತು ಬಾಕಿ ಹಣ ಸ್ಪಷ್ಟವಾಗಿ ಕಾಣಿಸುತ್ತದೆ.",
        targetTour: "snapshot",
        tab: "log",
      },
      {
        step: 4,
        title: "ಮಾತನಾಡಿ ದಾಖಲಿಸಿ",
        bullets: [
          "ಮೊದಲು ಹೊಸ ಗ್ರಾಹಕರನ್ನು ಸೇರಿಸಿ: 'ಅಮಿತ್ ಜಿ ಅವರಲ್ಲಿ ಹೊಸ ಪೇಂಟಿಂಗ್ ಕೆಲಸ, ದಿನಕ್ಕೆ 750 ರೂಪಾಯಿ'.",
          "ಕೆಲಸವನ್ನು ದಾಖಲಿಸಿ: 'ಇಂದು ರಮೇಶ್ ಜಿ ಅವರಲ್ಲಿ ಪೂರ್ಣ ದಿನ ಕೆಲಸ ಮಾಡಿದೆ'.",
          "ಅಡ್ವಾನ್ಸ್ ಅಥವಾ ಖರ್ಚು ಹೇಳಿ: '500 ರೂಪಾಯಿ ಅಡ್ವಾನ್ಸ್ ತೆಗೆದುಕೊಂಡು, 280 ರೂಪಾಯಿಗೆ ಬ್ರಷ್ ಖರೀದಿಸಿದೆ'.",
          "ಮಾತನಾಡುವಾಗಲೇ ತಿದ್ದಿ: '500 ಅಲ್ಲ, 600 ರೂಪಾಯಿ' — ಸರಿಯಾದ ಮೊತ್ತ ದಾಖಲಾಗುತ್ತದೆ.",
        ],
        spokenFemale:
          "ಕೆಳಗಿನ ಮೈಕ್ ಬಟನ್ ಒತ್ತಿ ಸಹಜವಾಗಿ ಮಾತನಾಡಿ. ಮಧ್ಯದಲ್ಲಿ ಮೊತ್ತವನ್ನು ತಿದ್ದಿದರೂ ಸರಿಯಾದ ಹಣ ದಾಖಲಾಗುತ್ತದೆ.",
        spokenMale:
          "ಕೆಳಗಿನ ಮೈಕ್ ಬಟನ್ ಒತ್ತಿ ಸಹಜವಾಗಿ ಮಾತನಾಡಿ. ಮಧ್ಯದಲ್ಲಿ ಮೊತ್ತವನ್ನು ತಿದ್ದಿದರೂ ಸರಿಯಾದ ಹಣ ದಾಖಲಾಗುತ್ತದೆ.",
        targetTour: "mic",
        tab: "log",
      },
      {
        step: 5,
        title: "ಡಿಜಿಟಲ್ ವರ್ಕ್ ಕಾರ್ಡ್ ಮತ್ತು ಇಂದಿನ ಹಾಜರಾತಿ",
        bullets: [
          "'ಇಂದಿನ ಹಾಜರಾತಿ' ಒತ್ತಿ ಈ ಗ್ರಾಹಕರ ಇಂದಿನ ಪೂರ್ಣ ಕೆಲಸದ ದಿನವನ್ನು ದಾಖಲಿಸಿ.",
          "ಕಾರ್ಡ್‌ಗಳು ಮತ್ತು ದಾಖಲಿಸಿದ ಕೆಲಸ, ಖರ್ಚುಗಳನ್ನು ನೋಡಲು ಎರಡು ವಿಭಾಗಗಳ ನಡುವೆ ಬದಲಿಸಿ.",
        ],
        spokenFemale:
          "ಪ್ರತಿ ವರ್ಕ್ ಕಾರ್ಡ್‌ನಲ್ಲಿ ದಿನಗೂಲಿ ಮತ್ತು ಬಾಕಿ ಮೊತ್ತ ಕಾಣುತ್ತದೆ. 'ಇಂದಿನ ಹಾಜರಾತಿ' ಒತ್ತಿ ಇಂದಿನ ಪೂರ್ಣ ದಿನವನ್ನು ದಾಖಲಿಸಿ.",
        spokenMale:
          "ಪ್ರತಿ ವರ್ಕ್ ಕಾರ್ಡ್‌ನಲ್ಲಿ ದಿನಗೂಲಿ ಮತ್ತು ಬಾಕಿ ಮೊತ್ತ ಕಾಣುತ್ತದೆ. 'ಇಂದಿನ ಹಾಜರಾತಿ' ಒತ್ತಿ ಇಂದಿನ ಪೂರ್ಣ ದಿನವನ್ನು ದಾಖಲಿಸಿ.",
        targetTour: "log-work",
        tab: "log",
        subView: "worklog",
      },
      {
        step: 6,
        title: "ಬಾಕಿ ಪಟ್ಟಿ, WhatsApp ಬಿಲ್ & UPI QR",
        bullets: [
          "ಪ್ರತಿ ಗ್ರಾಹಕರ ನಿವ್ವಳ ಬಾಕಿ ವಿವರ.",
          "WhatsApp ಬಿಲ್ ಮತ್ತು ಸ್ಕ್ಯಾನ್ ಮಾಡುವ UPI QR ಕಳುಹಿಸಿ.",
        ],
        spokenFemale:
          "ಬಾಕಿ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ಗ್ರಾಹಕರ ಬಾಕಿ ನೋಡಿ, WhatsApp ಬಿಲ್ ಮತ್ತು UPI QR ಕಳುಹಿಸಬಹುದು.",
        spokenMale:
          "ಬಾಕಿ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ಗ್ರಾಹಕರ ಬಾಕಿ ನೋಡಿ, WhatsApp ಬಿಲ್ ಮತ್ತು UPI QR ಕಳುಹಿಸಬಹುದು.",
        targetTour: "dues-tab",
        tab: "dues",
      },
      {
        step: 7,
        title: "ಪರಿಶೀಲಿಸಿದ PDF ಆದಾಯ ಪಾಸ್‌ಬುಕ್",
        bullets: [
          "ಬ್ಯಾಂಕ್ ಸಾಲ ಮತ್ತು KYC ಗಾಗಿ ಮಾಸಿಕ PDF ಪಾಸ್‌ಬುಕ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.",
        ],
        spokenFemale:
          "ಬ್ಯಾಂಕ್ ಸಾಲ ಮತ್ತು KYC ಗಾಗಿ ನಿಮ್ಮ ಮಾಸಿಕ PDF ಆದಾಯ ಪಾಸ್‌ಬುಕ್ ಅನ್ನು ಒಂದೇ ಟ್ಯಾಪ್‌ನಲ್ಲಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.",
        spokenMale:
          "ಬ್ಯಾಂಕ್ ಸಾಲ ಮತ್ತು KYC ಗಾಗಿ ನಿಮ್ಮ ಮಾಸಿಕ PDF ಆದಾಯ ಪಾಸ್‌ಬುಕ್ ಅನ್ನು ಒಂದೇ ಟ್ಯಾಪ್‌ನಲ್ಲಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.",
        targetTour: "passbook",
        tab: "dues",
        subView: "passbook",
      },
      {
        step: 8,
        title: "ಬ್ಯಾಂಕ್ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ & UPI ವಂಚನೆ ರಕ್ಷಣೆ",
        bullets: [
          "ಪಾವತಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಖಾತೆಗೆ ಜೋಡಿಸಿ.",
          "ನಕಲಿ QR ಮತ್ತು PIN ವಂಚನೆಗೆ ಕೆಂಪು ಎಚ್ಚರಿಕೆ & 1930 ಸಹಾಯವಾಣಿ.",
        ],
        spokenFemale:
          "ಬ್ಯಾಂಕ್ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ಪಾವತಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಪರಿಶೀಲಿಸಿ ವಂಚನೆಯಿಂದ ಸುರಕ್ಷಿತವಾಗಿರಿ. ಕೆಳಗಿನ ಆಯ್ಕೆಯಿಂದ ಪ್ರಾರಂಭಿಸಿ.",
        spokenMale:
          "ಬ್ಯಾಂಕ್ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ಪಾವತಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಪರಿಶೀಲಿಸಿ ವಂಚನೆಯಿಂದ ಸುರಕ್ಷಿತವಾಗಿರಿ. ಕೆಳಗಿನ ಆಯ್ಕೆಯಿಂದ ಪ್ರಾರಂಭಿಸಿ.",
        targetTour: "bank-upload",
        tab: "bank",
      },
    ],
  },

  bn: {
    ui: {
      tourBtn: "গাইড",
      replayTourBtn: "অ্যাপ ট্যুর দেখুন",
      skip: "বাদ দিন",
      back: "পিছনে",
      next: "পরবর্তী",
      replayAudio: "আবার শুনুন",
      audioOn: "ভয়েস চালু",
      audioOff: "ভয়েস বন্ধ",
      stepOf: "ধাপ {current} / {total}",
      loadSampleStart: "ডেমো ডেটা নিয়ে শুরু করুন",
      startFresh: "খালি অ্যাকাউন্ট দিয়ে শুরু করুন",
    },
    steps: [
      {
        step: 1,
        title: "নমস্কার! শ্রমবাণীতে স্বাগতম",
        bullets: [
          "আপনার ভয়েস-ফার্স্ট ডিজিটাল খাতা এবং UPI সুরক্ষা কবচ।",
          "টাইপ করার ঝামেলা নেই — শুধু বলুন, কাজ ও টাকা নিজেই লেখা হবে।",
          "অফলাইনেও আপনার বাংলা ভাষায় চলে।",
        ],
        spokenFemale:
          "নমস্কার! শ্রমবাণীতে স্বাগতম। আটটি সহজ ধাপে পুরো অ্যাপটি দেখে নেওয়া যাক।",
        spokenMale:
          "নমস্কার! শ্রমবাণীতে স্বাগতম। আটটি সহজ ধাপে পুরো অ্যাপটি দেখে নেওয়া যাক।",
        targetTour: null,
        tab: "log",
      },
      {
        step: 2,
        title: "উপরের বার: ভাষা, প্রোফাইল ও বড় অক্ষর",
        bullets: [
          "যেকোনো সময় ভাষা, নাম ও UPI ID পরিবর্তন করুন।",
          "ডেমো শুধু এই প্রোটোটাইপ ও এর বৈশিষ্ট্য পরীক্ষা করার জন্য।",
        ],
        spokenFemale:
          "উপরের বার থেকে ভাষা, নাম ও UPI ID বদলানো যায়। ডেমো শুধু এই প্রোটোটাইপ ও এর বৈশিষ্ট্য পরীক্ষা করার জন্য।",
        spokenMale:
          "উপরের বার থেকে ভাষা, নাম ও UPI ID বদলানো যায়। ডেমো শুধু এই প্রোটোটাইপ ও এর বৈশিষ্ট্য পরীক্ষা করার জন্য।",
        targetTour: "topbar",
        tab: "log",
      },
      {
        step: 3,
        title: "এক নজরে আয় ও বকেয়া",
        bullets: [
          "মোট আয় এবং গ্রাহকদের কাছে পাওনা টাকা একসাথে দেখুন।",
          "এক ট্যাপেই ভয়েসে পুরো হিসাব শুনুন।",
        ],
        spokenFemale:
          "এই কার্ডে আপনার মোট আয় ও বকেয়া টাকা এক নজরে দেখা যায়।",
        spokenMale:
          "এই কার্ডে আপনার মোট আয় ও বকেয়া টাকা এক নজরে দেখা যায়।",
        targetTour: "snapshot",
        tab: "log",
      },
      {
        step: 4,
        title: "বলে হিসাব লিখুন ও সংশোধন করুন",
        bullets: [
          "আগে নতুন গ্রাহক যোগ করুন: 'অমিতজির বাড়িতে নতুন রংয়ের কাজ, প্রতিদিন 750 টাকা'।",
          "কাজ লিখুন: 'আজ রমেশজির বাড়িতে পুরো দিন কাজ করেছি'।",
          "অগ্রিম বা খরচ বলুন: '500 টাকা অগ্রিম নিয়েছি আর 280 টাকায় ব্রাশ কিনেছি'।",
          "বলতে বলতেই সংশোধন করুন: '500 নয়, 600 টাকা' — সঠিক অঙ্কটি লেখা হবে।",
        ],
        spokenFemale:
          "নিচের মাইক বোতাম টিপে বলুন। বলার মাঝে অঙ্ক বদলালেও শ্রমবাণী সঠিক হিসাব লিখে নেবে।",
        spokenMale:
          "নিচের মাইক বোতাম টিপে বলুন। বলার মাঝে অঙ্ক বদলালেও শ্রমবাণী সঠিক হিসাব লিখে নেবে।",
        targetTour: "mic",
        tab: "log",
      },
      {
        step: 5,
        title: "ডিজিটাল ওয়ার্ক কার্ড ও আজকের হাজিরা",
        bullets: [
          "'আজকের হাজিরা' টিপে এই গ্রাহকের জন্য আজকের পুরো কর্মদিবস নথিভুক্ত করুন।",
          "কার্ড এবং নথিভুক্ত কাজ ও খরচ দেখতে দুই বিভাগের মধ্যে বদলান।",
        ],
        spokenFemale:
          "প্রতিটি কার্ডে দৈনিক মজুরি ও বকেয়া দেখা যায়। 'আজকের হাজিরা' টিপে আজকের পুরো কর্মদিবস নথিভুক্ত করুন।",
        spokenMale:
          "প্রতিটি কার্ডে দৈনিক মজুরি ও বকেয়া দেখা যায়। 'আজকের হাজিরা' টিপে আজকের পুরো কর্মদিবস নথিভুক্ত করুন।",
        targetTour: "log-work",
        tab: "log",
        subView: "worklog",
      },
      {
        step: 6,
        title: "বকেয়া, WhatsApp বিল ও UPI QR",
        bullets: [
          "প্রতিটি গ্রাহকের নিট বকেয়া হিসাব।",
          "এক ট্যাপে WhatsApp বিল ও স্ক্যানযোগ্য UPI QR পাঠান।",
        ],
        spokenFemale:
          "বকেয়া ট্যাবে গ্রাহকের পাওনা দেখে WhatsApp বিল ও UPI QR কোড পাঠানো যায়।",
        spokenMale:
          "বকেয়া ট্যাবে গ্রাহকের পাওনা দেখে WhatsApp বিল ও UPI QR কোড পাঠানো যায়।",
        targetTour: "dues-tab",
        tab: "dues",
      },
      {
        step: 7,
        title: "যাচাইকৃত মাসিক PDF আয় পাসবুক",
        bullets: [
          "ব্যাংক লোন ও KYC-এর জন্য মাসিক PDF পাসবুক ডাউনলোড করুন।",
        ],
        spokenFemale:
          "ব্যাংক লোন ও KYC-এর জন্য এক ক্লিকে মাসিক PDF আয় পাসবুক ডাউনলোড করুন।",
        spokenMale:
          "ব্যাংক লোন ও KYC-এর জন্য এক ক্লিকে মাসিক PDF আয় পাসবুক ডাউনলোড করুন।",
        targetTour: "passbook",
        tab: "dues",
        subView: "passbook",
      },
      {
        step: 8,
        title: "ব্যাংক স্ক্রিনশট ও লাল UPI সুরক্ষা কবচ",
        bullets: [
          "পেমেন্ট স্ক্রিনশট আপলোড করে গ্রাহকের পেমেন্ট ম্যাচ করুন।",
          "ভুয়ো QR বা PIN প্রতারণায় লাল সতর্কতা ও 1930 হেল্পলাইন।",
        ],
        spokenFemale:
          "ব্যাংক ট্যাবে স্ক্রিনশট দিয়ে আসল পেমেন্ট যাচাই করুন এবং প্রতারণা থেকে সুরক্ষিত থাকুন। নিচ থেকে শুরু করার মাধ্যম বেছে নিন।",
        spokenMale:
          "ব্যাংক ট্যাবে স্ক্রিনশট দিয়ে আসল পেমেন্ট যাচাই করুন এবং প্রতারণা থেকে সুরক্ষিত থাকুন। নিচ থেকে শুরু করার মাধ্যম বেছে নিন।",
        targetTour: "bank-upload",
        tab: "bank",
      },
    ],
  },

  gu: {
    ui: {
      tourBtn: "ગાઇડ",
      replayTourBtn: "એપ ટૂર જુઓ",
      skip: "છોડો",
      back: "પાછળ",
      next: "આગળ",
      replayAudio: "ફરી સાંભળો",
      audioOn: "અવાજ ચાલુ",
      audioOff: "અવાજ બંધ",
      stepOf: "પગલું {current} / {total}",
      loadSampleStart: "ડેમો ડેટા સાથે શરૂ કરો",
      startFresh: "ખાલી ખાતાથી શરૂ કરો",
    },
    steps: [
      {
        step: 1,
        title: "નમસ્તે! શ્રમવાણીમાં તમારું સ્વાગત છે",
        bullets: [
          "તમારું બોલીને ચાલતું ડિજિટલ ખાતાવહી અને UPI સુરક્ષા કવચ.",
          "ટાઇપ કરવાની જરૂર નથી — ફક્ત બોલો, કામ આપમેળે નોંધાશે.",
          "ઇન્ટરનેટ વગર (ઓફલાઇન) પણ તમારી ગુજરાતીમાં ચાલે છે.",
        ],
        spokenFemale:
          "નમસ્તે! શ્રમવાણીમાં તમારું સ્વાગત છે. આઠ સરળ પગલાંમાં આખી એપ જોઈ લઈએ.",
        spokenMale:
          "નમસ્તે! શ્રમવાણીમાં તમારું સ્વાગત છે. આઠ સરળ પગલાંમાં આખી એપ જોઈ લઈએ.",
        targetTour: null,
        tab: "log",
      },
      {
        step: 2,
        title: "ઉપરની પટ્ટી: ભાષા, પ્રોફાઇલ અને મોટા અક્ષર",
        bullets: [
          "ભાષા, નામ અને UPI ID ગમે ત્યારે બદલો.",
          "ડેમો ફક્ત આ પ્રોટોટાઇપ અને તેની સુવિધાઓ ચકાસવા માટે છે.",
        ],
        spokenFemale:
          "ઉપરની પટ્ટી પરથી ભાષા, નામ અને UPI ID બદલી શકાય છે. ડેમો ફક્ત આ પ્રોટોટાઇપ અને તેની સુવિધાઓ ચકાસવા માટે છે.",
        spokenMale:
          "ઉપરની પટ્ટી પરથી ભાષા, નામ અને UPI ID બદલી શકાય છે. ડેમો ફક્ત આ પ્રોટોટાઇપ અને તેની સુવિધાઓ ચકાસવા માટે છે.",
        targetTour: "topbar",
        tab: "log",
      },
      {
        step: 3,
        title: "એક નજરમાં કમાણી અને બાકી",
        bullets: [
          "કુલ કમાણી અને ગ્રાહકો પાસેથી લેવાની બાકી રકમ સામે જ દેખાય છે.",
          "એક ટૅપમાં અવાજ દ્વારા હિસાબ સાંભળો.",
        ],
        spokenFemale:
          "આ કાર્ડ પર તમારી કુલ કમાણી અને બાકી રકમ એક નજરમાં દેખાય છે.",
        spokenMale:
          "આ કાર્ડ પર તમારી કુલ કમાણી અને બાકી રકમ એક નજરમાં દેખાય છે.",
        targetTour: "snapshot",
        tab: "log",
      },
      {
        step: 4,
        title: "બોલીને નોંધો અને સુધારો",
        bullets: [
          "પહેલા નવો ગ્રાહક ઉમેરો: 'અમિતજીના ઘરે નવું પેઇન્ટિંગ કામ, રોજના 750 રૂપિયા'.",
          "કામ નોંધો: 'આજે રમેશજીના ઘરે આખો દિવસ કામ કર્યું'.",
          "ઉપાડ અથવા ખર્ચ કહો: '500 રૂપિયા ઉપાડ લીધા અને 280 રૂપિયાનો બ્રશ ખરીદ્યો'.",
          "બોલતાં બોલતાં સુધારો: '500 નહીં, 600 રૂપિયા' — સાચી રકમ નોંધાશે.",
        ],
        spokenFemale:
          "નીચેનું માઇક બટન દબાવીને બોલો. બોલતી વખતે રકમ સુધારો તો પણ સાચી રકમ નોંધાશે.",
        spokenMale:
          "નીચેનું માઇક બટન દબાવીને બોલો. બોલતી વખતે રકમ સુધારો તો પણ સાચી રકમ નોંધાશે.",
        targetTour: "mic",
        tab: "log",
      },
      {
        step: 5,
        title: "ડિજિટલ વર્ક કાર્ડ અને આજની હાજરી",
        bullets: [
          "'આજની હાજરી' દબાવી આ ગ્રાહક માટે આજનો આખો કામનો દિવસ નોંધો.",
          "કાર્ડ અને નોંધાયેલું કામ તથા ખર્ચ જોવા બંને વિભાગો વચ્ચે બદલો.",
        ],
        spokenFemale:
          "દરેક વર્ક કાર્ડમાં દૈનિક મજૂરી અને બાકી રકમ દેખાય છે. 'આજની હાજરી' દબાવી આજનો આખો દિવસ નોંધો.",
        spokenMale:
          "દરેક વર્ક કાર્ડમાં દૈનિક મજૂરી અને બાકી રકમ દેખાય છે. 'આજની હાજરી' દબાવી આજનો આખો દિવસ નોંધો.",
        targetTour: "log-work",
        tab: "log",
        subView: "worklog",
      },
      {
        step: 6,
        title: "બાકી, WhatsApp બિલ અને UPI QR",
        bullets: [
          "દરેક ગ્રાહકની ચોખ્ખી બાકી રકમ.",
          "એક ટૅપમાં WhatsApp બિલ અને સ્કેન થાય તેવો UPI QR મોકલો.",
        ],
        spokenFemale:
          "બાકી ટેબમાં ગ્રાહકોની બાકી જોઈને WhatsApp બિલ અને UPI QR મોકલી શકાય છે.",
        spokenMale:
          "બાકી ટેબમાં ગ્રાહકોની બાકી જોઈને WhatsApp બિલ અને UPI QR મોકલી શકાય છે.",
        targetTour: "dues-tab",
        tab: "dues",
      },
      {
        step: 7,
        title: "પ્રમાણિત માસિક PDF આવક પાસબુક",
        bullets: [
          "બેંક લોન અને KYC માટે માસિક PDF પાસબુક ડાઉનલોડ કરો.",
        ],
        spokenFemale:
          "બેંક લોન અને KYC માટે તમારી માસિક PDF આવક પાસબુક એક ટૅપમાં ડાઉનલોડ કરો.",
        spokenMale:
          "બેંક લોન અને KYC માટે તમારી માસિક PDF આવક પાસબુક એક ટૅપમાં ડાઉનલોડ કરો.",
        targetTour: "passbook",
        tab: "dues",
        subView: "passbook",
      },
      {
        step: 8,
        title: "બેંક સ્ક્રીનશૉટ અને UPI છેતરપિંડી કવચ",
        bullets: [
          "પેમેન્ટ સ્ક્રીનશૉટ અપલોડ કરી ગ્રાહકની ચુકવણી મેળવો.",
          "નકલી QR કે PIN છેતરપિંડી પર લાલ ચેતવણી અને 1930 હેલ્પલાઇન.",
        ],
        spokenFemale:
          "બેંક ટેબમાં સ્ક્રીનશૉટ ચકાસીને છેતરપિંડીથી સુરક્ષિત રહો. નીચેથી શરૂ કરવાનો વિકલ્પ પસંદ કરો.",
        spokenMale:
          "બેંક ટેબમાં સ્ક્રીનશૉટ ચકાસીને છેતરપિંડીથી સુરક્ષિત રહો. નીચેથી શરૂ કરવાનો વિકલ્પ પસંદ કરો.",
        targetTour: "bank-upload",
        tab: "bank",
      },
    ],
  },

  ml: {
    ui: {
      tourBtn: "ഗൈഡ്",
      replayTourBtn: "ആപ്പ് ടൂർ കാണുക",
      skip: "ഒഴിവാക്കുക",
      back: "പിന്നോട്ട്",
      next: "അടുത്തത്",
      replayAudio: "വീണ്ടും കേൾക്കുക",
      audioOn: "ശബ്ദം ഓൺ",
      audioOff: "ശബ്ദം ഓഫ്",
      stepOf: "ഘട്ടം {current} / {total}",
      loadSampleStart: "ഡെമോ ഡാറ്റയോടെ തുടങ്ങുക",
      startFresh: "പുതിയ അക്കൗണ്ടിൽ തുടങ്ങുക",
    },
    steps: [
      {
        step: 1,
        title: "നമസ്കാരം! ശ്രമവാണിയിലേക്ക് സ്വാഗതം",
        bullets: [
          "നിങ്ങളുടെ ശബ്ദ-അധിഷ്ഠിത ഡിജിറ്റൽ കണക്കുപുസ്തകവും UPI സുരക്ഷാ കവചവും.",
          "ടൈപ്പ് ചെയ്യേണ്ടതില്ല — സംസാരിച്ചാൽ മതി, ജോലി സ്വയം രേഖപ്പെടുത്തും.",
          "ഇന്റർനെറ്റ് ഇല്ലാതെയും മലയാളത്തിൽ പ്രവർത്തിക്കും.",
        ],
        spokenFemale:
          "നമസ്കാരം! ശ്രമവാണിയിലേക്ക് സ്വാഗതം. എട്ട് ലളിതമായ ഘട്ടങ്ങളിലൂടെ ആപ്പ് പരിചയപ്പെടാം.",
        spokenMale:
          "നമസ്കാരം! ശ്രമവാണിയിലേക്ക് സ്വാഗതം. എട്ട് ലളിതമായ ഘട്ടങ്ങളിലൂടെ ആപ്പ് പരിചയപ്പെടാം.",
        targetTour: null,
        tab: "log",
      },
      {
        step: 2,
        title: "മുകളിലെ ബാർ: ഭാഷ, പ്രൊഫൈൽ & വലിയ അക്ഷരം",
        bullets: [
          "ഭാഷ, പേര്, UPI ID എന്നിവ എപ്പോൾ വേണമെങ്കിലും മാറ്റാം.",
          "ഈ പ്രോട്ടോടൈപ്പും അതിന്റെ സവിശേഷതകളും പരീക്ഷിക്കാനായി മാത്രമാണ് ഡെമോ.",
        ],
        spokenFemale:
          "മുകളിലെ ബാറിൽ നിന്ന് ഭാഷ, പേര്, UPI ID എന്നിവ മാറ്റാം. ഈ പ്രോട്ടോടൈപ്പും അതിന്റെ സവിശേഷതകളും പരീക്ഷിക്കാനായി മാത്രമാണ് ഡെമോ.",
        spokenMale:
          "മുകളിലെ ബാറിൽ നിന്ന് ഭാഷ, പേര്, UPI ID എന്നിവ മാറ്റാം. ഈ പ്രോട്ടോടൈപ്പും അതിന്റെ സവിശേഷതകളും പരീക്ഷിക്കാനായി മാത്രമാണ് ഡെമോ.",
        targetTour: "topbar",
        tab: "log",
      },
      {
        step: 3,
        title: "വരുമാനവും കുടിശ്ശികയും ഒറ്റനോട്ടത്തിൽ",
        bullets: [
          "ആകെ വരുമാനവും കിട്ടാനുള്ള ബാക്കിയും ഒറ്റനോട്ടത്തിൽ കാണാം.",
          "ഒറ്റ ടാപ്പിൽ ശബ്ദത്തിലൂടെ കണക്ക് കേൾക്കാം.",
        ],
        spokenFemale:
          "ഈ കാർഡിൽ നിങ്ങളുടെ ആകെ വരുമാനവും ബാക്കി തുകയും വ്യക്തമായി കാണാം.",
        spokenMale:
          "ഈ കാർഡിൽ നിങ്ങളുടെ ആകെ വരുമാനവും ബാക്കി തുകയും വ്യക്തമായി കാണാം.",
        targetTour: "snapshot",
        tab: "log",
      },
      {
        step: 4,
        title: "സംസാരിച്ച് രേഖപ്പെടുത്തുക",
        bullets: [
          "ആദ്യം പുതിയ ഉപഭോക്താവിനെ ചേർക്കുക: 'അമിത് ജിയുടെ വീട്ടിൽ പുതിയ പെയിന്റിംഗ് ജോലി, ദിവസക്കൂലി 750 രൂപ'.",
          "ജോലി രേഖപ്പെടുത്തുക: 'ഇന്ന് രമേഷ് ജിയുടെ വീട്ടിൽ മുഴുവൻ ദിവസം ജോലി ചെയ്തു'.",
          "അഡ്വാൻസോ ചെലവോ പറയുക: '500 രൂപ അഡ്വാൻസ് വാങ്ങി, 280 രൂപയ്ക്ക് ബ്രഷ് വാങ്ങി'.",
          "പറയുമ്പോൾ തന്നെ തിരുത്തുക: '500 അല്ല, 600 രൂപ' — ശരിയായ തുക രേഖപ്പെടുത്തും.",
        ],
        spokenFemale:
          "താഴെയുള്ള മൈക്ക് ബട്ടൺ അമർത്തി സംസാരിക്കുക. ഇടയ്ക്ക് തുക തിരുത്തിയാലും ശരിയായ തുക രേഖപ്പെടുത്തും.",
        spokenMale:
          "താഴെയുള്ള മൈക്ക് ബട്ടൺ അമർത്തി സംസാരിക്കുക. ഇടയ്ക്ക് തുക തിരുത്തിയാലും ശരിയായ തുക രേഖപ്പെടുത്തും.",
        targetTour: "mic",
        tab: "log",
      },
      {
        step: 5,
        title: "ഡിജിറ്റൽ വർക്ക് കാർഡും ഇന്നത്തെ ഹാജരും",
        bullets: [
          "'ഇന്നത്തെ ഹാജർ' അമർത്തി ഈ ഉപഭോക്താവിന്റെ ഇന്നത്തെ മുഴുവൻ ജോലിദിവസം രേഖപ്പെടുത്തുക.",
          "കാർഡുകളും രേഖപ്പെടുത്തിയ ജോലിയും ചെലവും കാണാൻ രണ്ട് വിഭാഗങ്ങൾക്കിടയിൽ മാറുക.",
        ],
        spokenFemale:
          "ഓരോ വർക്ക് കാർഡിലും ദിവസക്കൂലിയും കിട്ടാനുള്ള തുകയും കാണാം. 'ഇന്നത്തെ ഹാജർ' അമർത്തി ഇന്നത്തെ മുഴുവൻ ദിവസം രേഖപ്പെടുത്തുക.",
        spokenMale:
          "ഓരോ വർക്ക് കാർഡിലും ദിവസക്കൂലിയും കിട്ടാനുള്ള തുകയും കാണാം. 'ഇന്നത്തെ ഹാജർ' അമർത്തി ഇന്നത്തെ മുഴുവൻ ദിവസം രേഖപ്പെടുത്തുക.",
        targetTour: "log-work",
        tab: "log",
        subView: "worklog",
      },
      {
        step: 6,
        title: "കുടിശ്ശിക, WhatsApp ബിൽ & UPI QR",
        bullets: [
          "ഓരോ ഉപഭോക്താവിന്റെയും ബാക്കി തുക.",
          "WhatsApp ബില്ലും സ്കാൻ ചെയ്യാവുന്ന UPI QR ഉം അയക്കാം.",
        ],
        spokenFemale:
          "കുടിശ്ശിക ടാബിൽ ബാക്കി തുക കണ്ട് WhatsApp ബില്ലും UPI QR ഉം അയക്കാം.",
        spokenMale:
          "കുടിശ്ശിക ടാബിൽ ബാക്കി തുക കണ്ട് WhatsApp ബില്ലും UPI QR ഉം അയക്കാം.",
        targetTour: "dues-tab",
        tab: "dues",
      },
      {
        step: 7,
        title: "പരിശോധിച്ച PDF വരുമാന പാസ്ബുക്ക്",
        bullets: [
          "ബാങ്ക് ലോണിനും KYC-ക്കുമായി പ്രതിമാസ PDF പാസ്ബുക്ക് ഡൗൺലോഡ് ചെയ്യുക.",
        ],
        spokenFemale:
          "ബാങ്ക് ലോണിനും KYC-ക്കുമായി പ്രതിമാസ PDF വരുമാന പാസ്ബുക്ക് ഒറ്റ ടാപ്പിൽ ഡൗൺലോഡ് ചെയ്യാം.",
        spokenMale:
          "ബാങ്ക് ലോണിനും KYC-ക്കുമായി പ്രതിമാസ PDF വരുമാന പാസ്ബുക്ക് ഒറ്റ ടാപ്പിൽ ഡൗൺലോഡ് ചെയ്യാം.",
        targetTour: "passbook",
        tab: "dues",
        subView: "passbook",
      },
      {
        step: 8,
        title: "ബാങ്ക് സ്ക്രീൻഷോട്ട് & UPI തട്ടിപ്പ് കവചം",
        bullets: [
          "പേയ്‌മെന്റ് സ്ക്രീൻഷോട്ട് അപ്‌ലോഡ് ചെയ്ത് അക്കൗണ്ടുമായി പൊരുത്തപ്പെടുത്തുക.",
          "വ്യാജ QR, PIN തട്ടിപ്പുകൾക്ക് ചുവപ്പ് മുന്നറിയിപ്പും 1930 ഹെൽപ്പ്‌ലൈനും.",
        ],
        spokenFemale:
          "ബാങ്ക് ടാബിൽ സ്ക്രീൻഷോട്ട് പരിശോധിച്ച് തട്ടിപ്പുകളിൽ നിന്ന് സുരക്ഷിതരാകുക. താഴെ നിന്ന് തുടങ്ങാനുള്ള വഴി തിരഞ്ഞെടുക്കുക.",
        spokenMale:
          "ബാങ്ക് ടാബിൽ സ്ക്രീൻഷോട്ട് പരിശോധിച്ച് തട്ടിപ്പുകളിൽ നിന്ന് സുരക്ഷിതരാകുക. താഴെ നിന്ന് തുടങ്ങാനുള്ള വഴി തിരഞ്ഞെടുക്കുക.",
        targetTour: "bank-upload",
        tab: "bank",
      },
    ],
  },
};

export function getTutorialBundle(lang: LanguageCode): TutorialLangBundle {
  return TUTORIAL_BY_LANG[lang] || TUTORIAL_BY_LANG.hinglish;
}
