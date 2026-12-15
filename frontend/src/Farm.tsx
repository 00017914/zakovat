import { useState } from "react";
import type { RecommendationResult } from "./lib/api";

export type Farm = {
  days: number[]; start: number; hours: number; flow: number;
  limit: number | null; minutes: number | null; billing: "area" | "volume";
  rate: number; budget: number; equipment: string;
};
type Row = { date: string; available: boolean; amount: number; minutes: number; gap: number };
export type Supply = { rows: Row[]; total: number; gap: number; cost: number; advice: string };
const initial: Farm = { days:[0,1,2,3,4,5,6], start:6, hours:3, flow:0,
  limit:null, minutes:null, billing:"volume", rate:0, budget:0, equipment:"" };
const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900";
const button = "rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white";
const weekdays = ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"];
const fmt = (n:number) => n.toLocaleString("ru-RU");

function FarmNumber({label, value, onChange}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label>
      {label}
      <input
        className={input}
        type="text"
        inputMode="decimal"
        placeholder={value === 0 ? "0" : undefined}
        value={draft ?? value ?? ""}
        onFocus={event => {
          if (value === 0) setDraft("");
          else event.currentTarget.select();
        }}
        onChange={event => {
          const text = event.target.value.replace(/\s/g, "");
          if (!/^\d*([.,]\d*)?$/.test(text)) return;
          const parsed = Number(text.replace(",", "."));
          if (/\d/.test(text) && !Number.isFinite(parsed)) return;
          setDraft(text);
          onChange(/\d/.test(text) ? parsed : null);
        }}
        onBlur={() => setDraft(null)}
      />
    </label>
  );
}

export function FarmInputs({value:f, change}:{value:Farm|null; change:(v:Farm|null)=>void}) {
  function number(key:"hours"|"flow"|"limit"|"minutes"|"rate"|"budget", label:string) {
    if (!f) return null;
    const optional = key === "limit" || key === "minutes";
    return <FarmNumber key={key} label={label} value={f[key]}
      onChange={value => change({...f, [key]: optional ? value : value ?? 0})} />;
  }
  return <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
    <label className="flex items-center gap-2 font-semibold text-emerald-900">
      <input type="checkbox" checked={!!f} onChange={e=>change(e.target.checked ? initial : null)}/>
      Учесть график подачи воды, тариф и оборудование
    </label>
    {f && <>
      <p className="mt-4">Дни подачи · местное время</p>
      <div className="my-3 flex flex-wrap gap-2">{weekdays.map((day,i)=>
        <button key={day} type="button" aria-pressed={f.days.includes(i)}
          className={f.days.includes(i)?button:"rounded-lg bg-white px-4 py-2"}
          onClick={()=>change({...f,days:f.days.includes(i)?f.days.filter(d=>d!==i):[...f.days,i]})}>{day}</button>)}</div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label>Начало подачи<select className={input} value={f.start} onChange={e=>change({...f,start:+e.target.value})}>
          {Array.from({length:24},(_,i)=><option key={i} value={i}>{i}:00</option>)}</select></label>
        {number("hours","Доступно часов в день")}
        {number("flow","Расход насоса, м³/ч")}
        {number("limit","Лимит м³/нед. · пусто — без лимита")}
        {number("minutes","Без счётчика · минут за обычный полив")}
        <label>Оплата<select className={input} value={f.billing} onChange={e=>change({...f,billing:e.target.value==="area"?"area":"volume"})}>
          <option value="volume">За м³</option><option value="area">За гектар</option></select></label>
        {f.billing==="area" && number("rate","Сум за гектар в неделю")}
        <label>Оборудование<input className={input} maxLength={120} placeholder="Например, насос и фильтр"
          value={f.equipment} onChange={e=>change({...f,equipment:e.target.value})}/></label>
        {number("budget","Бюджет на оборудование, сум")}
      </div>
      {f.minutes!==null && <p className="mt-3">Оценка по времени заменит обычный объём выше · {fmt(f.flow*f.minutes/60)} м³ за полив.</p>}
    </>}
  </div>;
}

type Entry = {date:string; note:string; cost:number; combined:boolean; done:boolean};
export function FarmPanel({owner,result}:{owner:string;result:RecommendationResult}) {
  const p=result.field_profile, f=p.farm!, s=result.supply!;
  const key=JSON.stringify(["farm-log",owner,p.name,p.location]);
  const [entries,set]=useState<Entry[]>(()=>JSON.parse(localStorage.getItem(key) || "[]"));
  const [error,warn]=useState("");
  function save(next:Entry[]) {
    try { localStorage.setItem(key,JSON.stringify(next)); set(next); warn(""); }
    catch { warn("Не удалось сохранить журнал в браузере."); }
  }
  const next=s.rows.find(r=>r.amount>0);
  return <section className="mb-6 rounded-xl border border-emerald-200 bg-white p-5 text-sm shadow-soft">
    <h2 className="text-xl font-semibold text-emerald-900">{p.name} · доступная вода на 7 дней</h2>
    <div className="my-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[["Первый полив",next?next.date+" · "+f.start+":00":"Нет в плане"],["План",fmt(s.total)+" м³"],
        ["Дефицит к концу недели",fmt(s.gap)+" м³"],["Плата "+(f.billing==="area"?"за площадь":"за объём"),fmt(s.cost)+" сум"]].map(([label,value])=>
        <div key={label} className="rounded-lg bg-emerald-50 p-3">{label}<strong className="block text-lg">{value}</strong></div>)}
    </div>
    <div className="grid gap-2 sm:grid-cols-4 lg:grid-cols-7">{s.rows.map(r=>
      <div key={r.date} className="rounded-lg border p-2">
        {new Date(r.date+"T12:00").toLocaleDateString("ru-RU",{weekday:"short",day:"numeric",month:"short"})}
        <strong className="block text-emerald-800">{r.available?fmt(r.amount)+" м³":"Нет подачи"}</strong>
        {r.amount>0 && <div>{f.start}:00 · {fmt(r.minutes)} мин</div>}
        {r.gap>0 && <div className="text-amber-800">Нехватка {fmt(r.gap)} м³</div>}
      </div>)}</div>
    <p className="mt-3">{s.advice}</p>
    <p className="mt-2 text-slate-600">План переносит нехватку на следующую подачу. Перед компенсацией проверьте влажность и впитываемость почвы. Графики ниже показывают расчётную потребность без ограничений.</p>
    <details className="mt-4 border-t pt-4"><summary className="cursor-pointer font-semibold text-emerald-800">
      Удобрения · календарь и история ({entries.length}) · потрачено {fmt(entries.reduce((a,b)=>a+(b.done?b.cost:0),0))} сум</summary>
      <p className="my-2">Записи сохраняются только в этом браузере для выбранного участка.</p>
      <form className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={e=>{
        e.preventDefault(); const data=new FormData(e.currentTarget);
        const date=String(data.get("date")), note=String(data.get("note")).trim();
        if(!note) return;
        save([...entries,{date,note,cost:Number(data.get("cost")),combined:data.has("combined"),done:false}]
          .sort((a,b)=>a.date.localeCompare(b.date)));
      }}>
        <label>Дата<input className={input} type="date" name="date" required defaultValue={next?.date ?? s.rows[0]?.date}/></label>
        <label>Удобрение и количество<input className={input} name="note" required maxLength={160}/></label>
        <label>Затраты, сум<input className={input} type="number" min="0" name="cost" defaultValue="0" required/></label>
        <label><input type="checkbox" name="combined"/> Вместе с поливом</label>
        <button className={button}>Запланировать</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {entries.map((item,i)=><div key={i} className="mt-3 flex flex-wrap items-center gap-3 border-t pt-3">
        <label><input type="checkbox" checked={item.done} onChange={()=>save(entries.map((v,j)=>i===j?{...v,done:!v.done}:v))}/> {item.done?"Выполнено":"В плане"}</label>
        {item.date} · {item.note} · {fmt(item.cost)} сум {item.combined && "· с поливом"}
        {item.combined && !item.done && !s.rows.some(r=>r.date===item.date && r.amount>0) && <span className="text-amber-800">Нет полива в текущем плане</span>}
        <button className="ml-auto text-rose-700" onClick={()=>save(entries.filter((_,j)=>i!==j))}>Удалить</button>
      </div>)}
    </details>
  </section>;
}
