import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, FlaskConical, MessageCircle, Truck } from "lucide-react";
import type { HomepageEditorConfig } from "@/lib/homepage-config";
export function CollectionRail({config}:{config:HomepageEditorConfig["collections"]}) {
 const items=config.items.filter(c=>c.active&&c.title&&c.href).sort((a,b)=>a.order-b.order);
 return items.length?<nav aria-label="Explorar coleções" className="store-collection-rail">{items.map(c=><article key={c.key} className="store-collection-tile store-image-tile" aria-label={c.title}>{c.imageUrl?<Image src={c.imageUrl} alt="" fill unoptimized sizes="(max-width:767px) 50vw, 220px" className="store-tile-background"/>:null}<div className="store-tile-content"><h2>{c.title}</h2><Link href={c.href} className="store-tile-explore" aria-label={`Explorar ${c.title}`}>Explorar<ArrowRight size={15}/></Link></div></article>)}</nav>:null;
}
export function CollectionPromos({config}:{config:HomepageEditorConfig["promos"]}) {
 const items=config.items.filter(c=>c.active&&(c.title||c.text||c.imageUrl)).sort((a,b)=>a.order-b.order);
 return items.length?<section className="store-promo-grid" aria-label="Descobrir mais">{items.map(c=><article key={c.key} className="store-promo store-image-tile" aria-label={c.title||undefined}>{c.imageUrl?<Image src={c.imageUrl} alt="" fill unoptimized sizes="(max-width:767px) 100vw, 500px" className="store-tile-background"/>:null}<div className="store-tile-content">{c.title?<h2>{c.title}</h2>:null}{c.text?<p>{c.text}</p>:null}{c.href?<Link href={c.href} className="store-tile-explore" aria-label={`${c.buttonLabel||"Explorar"} ${c.title}`.trim()}>{c.buttonLabel||"Explorar"}<ArrowRight size={16}/></Link>:null}</div></article>)}</section>:null;
}
export function StoreTrustPoints({config}:{config:HomepageEditorConfig["trust"]}) {
 const icons=[BadgeCheck,FlaskConical,Truck,MessageCircle];const items=config.items.filter(b=>b.title||b.text);
 return items.length?<section className="store-trust-points" aria-label="Comprar com confiança">{items.map((b,i)=>{const Icon=icons[i%icons.length];return <div key={i}><Icon size={23}/><span>{b.title?<strong>{b.title}</strong>:null}{b.text?<small>{b.text}</small>:null}</span></div>;})}</section>:null;
}
