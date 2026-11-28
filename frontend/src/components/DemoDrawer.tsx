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
    id: "settlement",
    step: "04",
    title: "Settlement + WhatsApp UPI Bill",
    subtitle: "Ramesh ji ka hisaab banao aur reminder bhejo",
    targetTab: "dues",
    type: "voice",
    payload: "Ramesh ji ka hisaab banao aur reminder bhejo",
  },
  {
    id: "scam_shield",
    step: "05",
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
  resetting: boolean;
  onClose: () => void;
  onRunScenario: (scenario: DemoScenario) => void;
  onResetDemo: () => void;
}

export const DemoDrawer: React.FC<DemoDrawerProps> = ({
  open,
  language,
  health,
  voiceSource = "Neural Voice (Swara)",
  resetting,
  onClose,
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
      default:
        return <ShieldAlert className="w-4 h-4 text-[#DC2626]" />;
    }
  };

  return (
    <div className="absolute inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-[2px] flex justify-end no-print">
      <div className="max-w-[356px] w-[90%] h-full bg-[#F8FAFC] shadow-2xl flex flex-col animate-slideUp border-l border-[#E2E8F0]">
        <div className="bg-white text-[#0F172A] px-4 py-4 shrink-0 space-y-2.5 border-b border-[#E2E8F0]">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-extrabold text-sm">{t.demoTitle}</div>
              <div className="text-[11px] text-[#64748B]">{t.demoSubtitle}</div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569]"
              aria-label={t.cancel}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${
                isGemini
                  ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]"
                  : "bg-[#F0FDF4] border-[#BBF7D0] text-[#16A34A]"
              }`}
            >
              {isGemini ? <Bot className="w-3 h-3" /> : <Cpu className="w-3 h-3" />}
              <span>{isGemini ? t.engineGeminiReady : t.engineLocalReady}</span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-bold border bg-[#F0FDFA] border-[#99F6E4] text-[#0D9488]">
              <span>🔊 {voiceSource}</span>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
          {DEMO_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => onRunScenario(sc)}
              className="w-full text-left rounded-[16px] border border-[#E2E8F0] hover:border-[#1D4ED8] bg-white p-3 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-all group"
            >
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {sc.step}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {iconFor(sc.id)}
                      <span className="font-bold text-xs text-[#0F172A] truncate">
                        {sc.title}
                      </span>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] group-hover:bg-[#1D4ED8] group-hover:text-white text-[10px] font-bold transition-colors">
                      <span>Run</span>
                      <Play className="w-2.5 h-2.5 fill-current" />
                    </span>
                  </div>

                  <div className="text-[11px] text-[#64748B] mt-1">{sc.subtitle}</div>
                  <div className="text-[10px] font-mono text-[#475569] bg-[#F1F5F9] rounded-lg px-2 py-1 mt-1.5 line-clamp-2">
                    "{sc.payload}"
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>

        <div className="p-3.5 border-t border-[#E2E8F0] bg-white shrink-0">
          <button
            type="button"
            disabled={resetting}
            onClick={onResetDemo}
            className="w-full h-11 px-4 rounded-[14px] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] font-bold text-xs flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className={`w-4 h-4 ${resetting ? "animate-spin" : ""}`} />
            <span>{resetting ? t.demoResettingBtn : t.demoResetBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
