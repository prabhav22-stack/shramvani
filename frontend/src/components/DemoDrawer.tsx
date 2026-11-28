import React from "react";
import {
  Bot,
  Briefcase,
  Cpu,
  FileText,
  Layers,
  Play,
  RotateCcw,
  ShieldAlert,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { HealthStatus, LanguageCode } from "../types";

export interface DemoScenario {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  targetTab: "log" | "dues" | "bank";
  type: "voice" | "bank_sms";
  payload: string;
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "new_card",
    step: "01",
    title: "New Work Card (Spoken Rate)",
    subtitle: "Verma ji plumbing • saade saat sau roz • Sunday chhutti",
    targetTab: "log",
    type: "voice",
    payload:
      "Verma ji ke ghar plumbing ka kaam, saade saat sau roz, Sunday chhutti, Saturday payment",
  },
  {
    id: "multi_intent",
    step: "02",
    title: "Multi-Intent + Self-Correction",
    subtitle: "Dedh din kaam • 500... nahi 600 kharchi • 280 brush",
    targetTab: "log",
    type: "voice",
    payload:
      "Aaj Ramesh ji ke yahan dedh din kaam, 500... nahi 600 kharchi liya, aur 280 ka brush kharida",
  },
  {
    id: "disambiguation",
    step: "03",
    title: "Duplicate Client Disambiguation",
    subtitle: "Sharma ji → Sharma Electronics vs Flat 302",
    targetTab: "log",
    type: "voice",
    payload: "Sharma ji ke yahan aaj full day aur 300 advance liya",
  },
  {
    id: "query_due",
    step: "04",
    title: "Voice Balance Query (?)",
    subtitle: "Ramesh ji ka kitna baaki hai?",
    targetTab: "log",
    type: "voice",
    payload: "Ramesh ji ka kitna baaki hai?",
  },
  {
    id: "settlement",
    step: "05",
    title: "Settlement + WhatsApp UPI Bill",
    subtitle: "Ramesh ji ka hisaab banao aur reminder bhejo",
    targetTab: "dues",
    type: "voice",
    payload: "Ramesh ji ka hisaab banao aur reminder bhejo",
  },
  {
    id: "scam_shield",
    step: "06",
    title: "Fake UPI Collect Scam Shield",
    subtitle: "Detects ₹4,500 KYC-Verify Collect PIN Trap",
    targetTab: "bank",
    type: "bank_sms",
    payload:
      "You have received a UPI Collect Request of Rs. 4,500 from KYC-Verify. Enter UPI PIN to receive cashback.",
  },
];

interface DemoDrawerProps {
  open: boolean;
  language: LanguageCode;
  health: HealthStatus | null;
  voiceSource?: string;
  isOffline: boolean;
  resetting: boolean;
  onClose: () => void;
  onToggleOffline: () => void;
  onRunScenario: (scenario: DemoScenario) => void;
  onResetDemo: () => void;
}

export const DemoDrawer: React.FC<DemoDrawerProps> = ({
  open,
  language,
  health,
  voiceSource = "Neural Voice (Swara)",
  isOffline,
  resetting,
  onClose,
  onToggleOffline,
  onRunScenario,
  onResetDemo,
}) => {
  if (!open) return null;

  const t = TRANSLATIONS[language];
  const isGemini = Boolean(health?.api_key_set);

  const iconFor = (id: string) => {
    switch (id) {
      case "new_card":
        return <Briefcase className="w-4 h-4 text-[#1D4ED8]" />;
      case "multi_intent":
        return <Layers className="w-4 h-4 text-[#16A34A]" />;
      case "disambiguation":
        return <Users className="w-4 h-4 text-[#0D9488]" />;
      case "settlement":
        return <FileText className="w-4 h-4 text-[#D97706]" />;
      case "query_due":
        return <Play className="w-4 h-4 text-[#1D4ED8]" />;
      default:
        return <ShieldAlert className="w-4 h-4 text-[#DC2626]" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex items-end justify-center no-print"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[408px] max-h-[84dvh] bg-[#F8FAFC] rounded-t-[24px] border-t border-x border-[#E2E8F0] flex flex-col animate-slideUp overflow-hidden"
      >
        <div className="bg-white px-4 pt-2.5 pb-3.5 border-b border-[#E2E8F0] shrink-0 space-y-2.5">
          <div className="w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-bold text-[16px] text-[#0F172A]">{t.demoTitle}</div>
              <div className="text-[12px] text-[#64748B]">{t.demoSubtitle}</div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569]"
              aria-label={t.cancel}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                isGemini
                  ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]"
                  : "bg-[#F0FDF4] border-[#BBF7D0] text-[#16A34A]"
              }`}
            >
              {isGemini ? <Bot className="w-3 h-3" /> : <Cpu className="w-3 h-3" />}
              <span>{isGemini ? t.engineGeminiReady : t.engineLocalReady}</span>
            </span>

            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-[#F0FDFA] border-[#99F6E4] text-[#0D9488]">
              <span>{voiceSource}</span>
            </span>

            <button
              type="button"
              onClick={onToggleOffline}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                isOffline
                  ? "bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]"
                  : "bg-white border-[#E2E8F0] text-[#475569] hover:border-[#1D4ED8]"
              }`}
            >
              {isOffline ? <WifiOff className="w-3 h-3" /> : <Wifi className="w-3 h-3 text-[#16A34A]" />}
              <span>{isOffline ? t.offlineLabel : t.onlineLabel}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {DEMO_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => onRunScenario(sc)}
              className="w-full text-left rounded-[16px] border border-[#E2E8F0] hover:border-[#1D4ED8] bg-white p-3.5 transition-colors group"
            >
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {sc.step}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {iconFor(sc.id)}
                      <span className="font-semibold text-[14px] text-[#0F172A] truncate">
                        {sc.title}
                      </span>
                    </div>
                    <Play className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                  </div>
                  <div className="text-[12px] text-[#64748B] mt-0.5">{sc.subtitle}</div>
                </div>
              </div>
            </button>
          ))}
        </div>

        <div className="p-4 border-t border-[#E2E8F0] bg-white shrink-0">
          <button
            type="button"
            disabled={resetting}
            onClick={onResetDemo}
            className="w-full h-11 px-4 rounded-[14px] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] font-bold text-[13px] flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className={`w-4 h-4 ${resetting ? "animate-spin" : ""}`} />
            <span>{resetting ? t.demoResettingBtn : t.demoResetBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
