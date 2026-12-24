import React from "react";
import { ChevronDown, Globe, HelpCircle, UserRound, Settings2, BookOpen, Wallet, ShieldCheck, AudioLines } from "lucide-react";
import { getLanguageMeta, TRANSLATIONS } from "../i18n/translations";
import { getTutorialBundle } from "../i18n/tutorialTranslations";
import { LanguageCode, TabId } from "../types";
import { getGreetingByTime } from "../utils/format";

interface TopBarProps {
  tab: TabId; navigate: (id:TabId)=>void;
  language: LanguageCode;
  workerName?: string;
  isOffline: boolean;
  offlineCount: number;
  largeText: boolean;
  onOpenProfileModal: () => void;
  onOpenLanguagePicker: () => void;
  onToggleOffline: () => void;
  onToggleLargeText: () => void;
  onOpenDemo: () => void;
  onOpenTutorial: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  language,
  tab, navigate, workerName,
  isOffline,
  offlineCount,
  largeText,
  onOpenProfileModal,
  onOpenLanguagePicker,
  onToggleOffline,
  onToggleLargeText,
  onOpenDemo,
  onOpenTutorial,
}) => {
  const meta = getLanguageMeta(language);
  const t = TRANSLATIONS[language];
  const tourUi = getTutorialBundle(language).ui;
  const menu = React.useRef<HTMLDetailsElement>(null);
  React.useEffect(() => {
    const close = (e: Event) => {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const en = language === "en";
  return <header className="mast no-print" data-tour="topbar"><div className="wrap">
    <button className="brand" onClick={()=>navigate("log")}><span><AudioLines size={24}/></span>ShramVani</button>
    <nav>{(["log","dues","bank"] as const).map((id,i)=>{
      const Icon = [BookOpen,Wallet,ShieldCheck][i];
      return <button key={id} aria-current={tab===id?"page":undefined} onClick={()=>navigate(id)}>
        <Icon size={18}/>{(en ? ["Work log","Dues","Bank shield"] : [t.tabLog,t.tabDues,t.tabBank])[i]}
      </button>
    })}</nav>
    <div className="tools">
      <button onClick={onToggleOffline} className={isOffline?"away":"online"}><i/>{isOffline?t.offlineLabel:t.onlineLabel}{offlineCount>0 && " ("+offlineCount+")"}</button>
      <button onClick={onOpenLanguagePicker} title={t.welcomeChangeLang}><Globe size={17}/>{en?"English":meta.shortLabel}<ChevronDown size={14}/></button>
      <details ref={menu} onKeyDown={e=>{if(e.key==="Escape")e.currentTarget.open=false}}>
        <summary aria-label="Settings"><Settings2 size={19}/></summary>
        <div onClick={()=>{if(menu.current)menu.current.open=false}}>
          <button onClick={onOpenProfileModal}>{workerName || "Profile & voice"}</button>
          <button onClick={onToggleLargeText} aria-pressed={largeText}>A+ Large text {largeText && "✓"}</button>
          <button onClick={onOpenTutorial}>{tourUi.tourBtn}</button>
          <button onClick={onOpenDemo}>{t.demoLabel}</button>
        </div>
      </details>
      <button className="avatar" aria-label="Profile" onClick={onOpenProfileModal}>{workerName?.trim()[0] || <UserRound size={18}/>}</button>
    </div>
  </div></header>
};
