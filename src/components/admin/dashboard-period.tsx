"use client";
import {useState} from "react";
import {CalendarDays, ChevronDown} from "lucide-react";
export function DashboardPeriod({period,from,to}:{period:string;from:string;to:string}){
  const [selected,setSelected]=useState(period);
  return <form className="dashboard-period"><label><CalendarDays size={17}/><span className="sr-only">Período</span><select name="period" aria-label="Período do Dashboard" value={selected} onChange={e=>{setSelected(e.target.value);if(e.target.value!=="custom")e.currentTarget.form?.requestSubmit();}}>{[["today","Hoje"],["week","Esta semana"],["month","Este mês"],["year","Este ano"],["custom","Personalizado"]].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><ChevronDown size={14}/></label>{selected==="custom"?<><label>De<input aria-label="Data inicial" name="from" type="date" defaultValue={from} required/></label><label>Até<input aria-label="Data final" name="to" type="date" defaultValue={to} required/></label><button className="admin-primary" type="submit">Aplicar</button></>:null}</form>;
}
