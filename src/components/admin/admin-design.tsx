import Link from "next/link";
import {ArrowDownLeft, ArrowUpRight, BadgeEuro, Boxes, ChartNoAxesCombined, CircleAlert, ClipboardList, CreditCard, Package, PackageCheck, PackageX, ShoppingBag, Store, Truck, Users, Wallet} from "lucide-react";
import type {ReactNode} from "react";

const icons = {sales: ShoppingBag, money: Wallet, received: CreditCard, units: PackageCheck, stock: Boxes, references: Package, low: CircleAlert, out: PackageX, orders: ClipboardList, truck: Truck, clients: Users, debt: BadgeEuro, chart: ChartNoAxesCombined, supplier: Store};
export type MetricIcon = keyof typeof icons;
export type MetricTone = "gold" | "green" | "amber" | "red" | "blue";

export function AdminMetric({label, value, note, icon="stock", tone="gold", href, onClick, active=false, compact=false}: {label:string; value:ReactNode; note?:ReactNode; icon?:MetricIcon; tone?:MetricTone; href?:string; onClick?:()=>void; active?:boolean; compact?:boolean}) {
  const Icon=icons[icon];
  const content=<><span className="metric-icon"><Icon size={22} strokeWidth={1.7}/></span><span className="metric-copy"><span className="metric-label">{label}</span><strong className="metric-value">{value}</strong>{note?<small className="metric-note">{note}</small>:null}</span>{href?<ArrowUpRight className="metric-link" size={16}/>:null}</>;
  const className=`premium-metric tone-${tone}${compact?" metric-compact":""}`;
  return href?<Link href={href} className={className}>{content}</Link>:onClick?<button type="button" className={className} aria-pressed={active} onClick={onClick}>{content}</button>:<div className={className}>{content}</div>;
}

export function AdminBadge({tone="gold",children}:{tone?:MetricTone|"neutral";children:ReactNode}){return <span className={`admin-badge badge-${tone}`}><span aria-hidden="true"/>{children}</span>;}

export function OrderProgress({status,received,total}:{status:string;received:number;total:number}){
  const index=status==="RECEIVED"?3:status==="PARTIAL"?2:status==="SHIPPED"?1:0;
  if(status==="CANCELLED")return <AdminBadge tone="red">Encomenda cancelada</AdminBadge>;
  if(status==="DRAFT")return <AdminBadge tone="neutral">Rascunho · por confirmar</AdminBadge>;
  return <div className="order-progress" aria-label={`${received} de ${total} unidades recebidas`}><ol>{["Encomendada","Enviada",status==="PARTIAL"?"Receção parcial":"Recebida"].map((label,i)=><li className={i<=index?"is-complete":""} key={label}><span>{i<index||status==="RECEIVED"?"✓":i+1}</span><small>{label}</small></li>)}</ol><p><PackageCheck size={14}/>{received} / {total} unidades recebidas</p></div>;
}

export function AdminChange({value}:{value:number|null}){return <span className={`metric-comparison ${value===null?"":value>=0?"positive":"negative"}`}>{value!==null?(value>=0?<ArrowUpRight size={14}/>:<ArrowDownLeft size={14}/>):null}{value===null?"Sem período anterior comparável":`${value>=0?"+":""}${value.toFixed(1).replace(".",",")}% face ao período anterior`}</span>;}
