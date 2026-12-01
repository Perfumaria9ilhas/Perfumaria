"use client";
import {useId,useState} from "react";
import {formatPrice} from "@/lib/format";

export function RevenueChart({series}:{series:{dateKey:string;revenue:number}[]}){
  const id=useId().replace(/:/g,"");const [active,setActive]=useState<number|null>(null);
  const max=Math.max(100,...series.map(p=>p.revenue));const ceiling=Math.ceil(max/1000)*1000;
  const width=700,height=240,left=62,right=22,top=20,bottom=38;
  const x=(i:number)=>left+(width-left-right)*(series.length===1?.5:i/Math.max(1,series.length-1));
  const y=(v:number)=>height-bottom-(height-top-bottom)*v/ceiling;
  const points=series.map((p,i)=>`${x(i)},${y(p.revenue)}`).join(" ");
  const area=series.length?`M${x(0)},${height-bottom} L${series.map((p,i)=>`${x(i)},${y(p.revenue)}`).join(" L")} L${x(series.length-1)},${height-bottom} Z`:"";
  const date=(s:string)=>new Date(s+"T12:00:00Z").toLocaleDateString("pt-PT",{day:"numeric",month:"short",timeZone:"Atlantic/Azores"});
  return <div className="revenue-chart"><div className="chart-tooltip" aria-live="polite">{active!==null&&series[active]?<><span>{date(series[active].dateKey)}</span><strong>{formatPrice(series[active].revenue)}</strong><small>Toque para analisar este dia</small></>:<><span className="chart-legend-dot"/>Valor vendido · selecione um dia para analisar</>}</div><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Evolução do valor vendido no período"><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#bd963e" stopOpacity=".23"/><stop offset="100%" stopColor="#bd963e" stopOpacity=".015"/></linearGradient></defs>{[0,1,2,3,4].map(t=>{const value=ceiling*t/4;return <g key={t}><line x1={left} x2={width-right} y1={y(value)} y2={y(value)} stroke="#eaece8" strokeDasharray={t?"3 5":undefined}/><text x={left-12} y={y(value)+4} textAnchor="end">{(value/100).toLocaleString("pt-PT",{maximumFractionDigits:0})} €</text></g>;})}<path d={area} fill={`url(#${id})`}/><polyline points={points} fill="none" stroke="#b08a2c" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>{series.map((p,i)=><a key={p.dateKey} href={`/admin/estatisticas?period=custom&from=${p.dateKey}&to=${p.dateKey}`} aria-label={`${date(p.dateKey)}: ${formatPrice(p.revenue)}. Consultar estatísticas.`} onMouseEnter={()=>setActive(i)} onFocus={()=>setActive(i)}><title>{`${date(p.dateKey)} · ${formatPrice(p.revenue)}`}</title><rect x={x(i)-Math.max(5,(width-left-right)/Math.max(1,series.length)/2)} y={top} width={Math.max(10,(width-left-right)/Math.max(1,series.length))} height={height-top-bottom+10} fill="transparent"/><circle cx={x(i)} cy={y(p.revenue)} r={active===i?6:series.length<15?4:0} fill="white" stroke="#b08a2c" strokeWidth="2"/></a>)}{series.filter((_,i)=>i===0||i===series.length-1||i%Math.max(1,Math.floor(series.length/5))===0).map(p=><text key={p.dateKey} x={x(series.indexOf(p))} y={height-9} textAnchor="middle">{date(p.dateKey)}</text>)}</svg></div>;
}
