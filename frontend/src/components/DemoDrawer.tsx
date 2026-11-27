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
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { HealthStatus } from "../types";

export interface DemoScenario {
  id: string;
  step: number;
  title: string;
  subtitle: string;
  targetTab: "log" | "dues" | "bank";
  type: "voice" | "bank_sms";
  payload: string;
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "new_card",
    step: 1,
    title: "New Work Card (Spoken Rate)",
    subtitle: "Verma ji plumbing • saade saat sau roz • Sunday chhutti",
    targetTab: "log",
    type: "voice",
    payload:
      "Verma ji ke ghar plumbing ka kaam, saade saat sau roz, Sunday chhutti, Saturday payment",
  },
  {
    id: "multi_intent",
    step: 2,
    title: "Multi-Intent + Self-Correction",
    subtitle: "Dedh din kaam • 500... nahi 600 kharchi • 280 brush",
    targetTab: "log",
    type: "voice",
    payload:
      "Aaj Ramesh ji ke yahan dedh din kaam, 500... nahi 600 kharchi liya, aur 280 ka brush kharida",
  },
  {
    id: "disambiguation",
    step: 3,
    title: "Duplicate Client Disambiguation",
    subtitle: "Sharma ji → Sharma Electronics vs Flat 302",
    targetTab: "log",
    type: "voice",
    payload: "Sharma ji ke yahan aaj full day aur 300 advance liya",
  },
  {
    id: "settlement",
    step: 4,
    title: "Settlement + WhatsApp UPI Bill",
    subtitle: "Ramesh ji ka hisaab banao aur reminder bhejo",
    targetTab: "dues",
    type: "voice",
    payload: "Ramesh ji ka hisaab banao aur reminder bhejo",
  },
  {
    id: "scam_shield",
    step: 5,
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
  health: HealthStatus | null;
  resetting: boolean;
  onClose: () => void;
  onRunScenario: (scenario: DemoScenario) => void;
  onResetDemo: () => void;
}

export const DemoDrawer: React.FC<DemoDrawerProps> = ({
  open,
  health,
  resetting,
  onClose,
  onRunScenario,
  onResetDemo,
}) => {
  if (!open) return null;

  const isGemini = Boolean(health?.api_key_set);

  const iconFor = (id: string) => {
    switch (id) {
      case "new_card":
        return <Briefcase className="w-4 h-4 text-orange-600" />;
      case "multi_intent":
        return <Layers className="w-4 h-4 text-emerald-600" />;
      case "disambiguation":
        return <Users className="w-4 h-4 text-indigo-600" />;
      case "settlement":
        return <FileText className="w-4 h-4 text-amber-600" />;
      default:
        return <ShieldAlert className="w-4 h-4 text-rose-600" />;
    }
  };

  return (
    <div className="absolute inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex justify-end no-print">
      <div className="max-w-[360px] w-[90%] h-full bg-white shadow-2xl flex flex-col animate-slideUp">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0F1D36] to-[#182C50] text-white px-4 py-4 shrink-0 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-300" />
              <div>
                <div className="font-extrabold text-sm">Live Demo Mode</div>
                <div className="text-[11px] text-slate-300">
                  Interactive judge storyboard
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-200"
              aria-label="Close Demo Drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Engine Status Pill */}
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-bold border ${
              isGemini
                ? "bg-indigo-500/25 border-indigo-300/40 text-indigo-100"
                : "bg-emerald-500/20 border-emerald-400/35 text-emerald-200"
            }`}
          >
            {isGemini ? <Bot className="w-3.5 h-3.5" /> : <Cpu className="w-3.5 h-3.5" />}
            <span>
              {isGemini
                ? "✨ Gemini Enhanced Mode"
                : "Local Voice Engine — Ready (API key not set)"}
            </span>
          </div>
        </div>

        {/* 5 Numbered Storyboard Demo Cards */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#F6F4EF]">
          {DEMO_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => onRunScenario(sc)}
              className="w-full text-left rounded-2xl border border-stone-200 hover:border-orange-400 bg-white p-3.5 shadow-sm transition-all group"
            >
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-full bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                  {sc.step}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {iconFor(sc.id)}
                      <span className="font-bold text-xs text-slate-900 truncate">
                        {sc.title}
                      </span>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 group-hover:bg-orange-500 group-hover:text-white text-[10px] font-extrabold transition-colors">
                      <span>Run</span>
                      <Play className="w-2.5 h-2.5 fill-current" />
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-500 mt-1">{sc.subtitle}</div>
                  <div className="text-[10px] font-mono text-slate-600 bg-stone-100 rounded-lg px-2 py-1.5 mt-2 line-clamp-2">
                    "{sc.payload}"
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Reset Demo Data Footer */}
        <div className="p-3.5 border-t border-stone-200 bg-white shrink-0">
          <button
            type="button"
            disabled={resetting}
            onClick={onResetDemo}
            className="w-full h-11 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-extrabold text-xs flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className={`w-4 h-4 ${resetting ? "animate-spin" : ""}`} />
            <span>{resetting ? "Resetting..." : "Reset Demo Data"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
