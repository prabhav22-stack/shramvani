import {useRef,useEffect,useState} from "react";
import {X} from "lucide-react";
import {LanguageCode, LedgerItemDraft, WorkCard, WorkCardCreate} from "../types";
import {TRANSLATIONS} from "../i18n/translations";
import {formatINR} from "../utils/format";

export function today(){
  const now=new Date();
  return new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
}

export function ManualEntry({initial,cards,save,close,language}:{
  initial:"client"|"entry"; cards:WorkCard[]; language:LanguageCode;
  save:(items:LedgerItemDraft[],card?:WorkCardCreate)=>Promise<void>; close:()=>void
}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [id,setId]=useState(initial==="client"||!cards.length?0:cards[0].id);
  const [kind,setKind]=useState<LedgerItemDraft["entry_type"]>("earning");
  const [days,setDays]=useState("1");
  const [rate,setRate]=useState("");
  const [amount,setAmount]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const card=cards.find(c=>c.id===id);
  const t=TRANSLATIONS[language];
  const value=amount??(kind==="earning" && days ? String(Math.round(Number(days)*(card?.daily_rate||Number(rate))*100)/100):"");
  useEffect(()=>{dialog.current?.showModal()},[]);
  return <dialog className="manual" ref={dialog} onCancel={e=>busy?e.preventDefault():close()}>
    <form onSubmit={async e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget);
      const get=(key:string)=>String(data.get(key)||"").trim();
      if(busy)return;
      setBusy(true);
      try{
        await save(initial==="client"?[]:[{card_id:id||null,client_name:card?.client_name||get("name"),entry_type:kind,amount:Number(value),days:kind==="earning"&&days?Number(days):null,note:get("note"),status:kind==="payment"?"paid":"confirmed",work_date:get("date")}],
        id?undefined:{client_name:get("name"),trade:get("trade")||"General Work",phone:get("phone"),daily_rate:Number(rate),leave_rule:"None",payout_cycle:get("cycle")});
        close();
      }catch{setError(true);setBusy(false)}
    }}>
      <div className="line"><h2>{initial==="client"?"Add client":"Add entry"}</h2><button type="button" disabled={busy} onClick={close} aria-label={t.cancel}><X/></button></div>
      {initial==="entry" && <label>Client<select value={id} onChange={e=>{setId(+e.target.value);setAmount(null)}}>
        {cards.map(c=><option key={c.id} value={c.id}>{c.client_name} · {formatINR(c.daily_rate)}/{t.perDayUnit}</option>)}<option value={0}>+ New client</option></select></label>}
      {!id && <>
        <label>Client name<input name="name" required pattern=".*\S.*" maxLength={120}/></label>
        <div className="pair"><label>Trade<input name="trade" maxLength={80}/></label><label>{t.rateLabel} (₹)<input required type="number" min=".01" step=".01" value={rate} onChange={e=>{setRate(e.target.value);setAmount(null)}}/></label></div>
        <div className="pair"><label>Phone<input type="tel" name="phone" maxLength={32}/></label><label>{t.payoutLabel}<select name="cycle">{["Weekly","Daily","Monthly","Per job"].map(c=><option key={c}>{c}</option>)}</select></label></div>
      </>}
      {initial==="entry" && <>
        <div className="pair"><label>Type<select value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setAmount(null)}}>
          <option value="earning">{t.badgeEarned}</option><option value="advance">{t.badgeAdvance}</option><option value="parts">{t.badgeParts}</option><option value="payment">{t.amountHintPaid}</option></select></label>
          <label>Date<input type="date" name="date" required max={today()} defaultValue={today()}/></label></div>
        <div className="pair">{kind==="earning"&&<label>Days<input type="number" min=".01" step=".01" value={days} onChange={e=>{setDays(e.target.value);setAmount(null)}}/></label>}
          <label>Amount (₹)<input type="number" min=".01" step=".01" required value={value} onChange={e=>setAmount(e.target.value)}/></label></div>
        <label>Note<input name="note" maxLength={250}/></label>
      </>}
      {error&&<p role="alert">Could not save. Check your connection and try again.</p>}
      <button className="primary" disabled={busy}>{busy?"…":t.confirmSaveBtn}</button>
    </form>
  </dialog>
}
