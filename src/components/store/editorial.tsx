import Image from "next/image";
import Link from "next/link";
import {ArrowRight, BadgeCheck, CreditCard, Gift, Headphones, MapPin, Truck} from "lucide-react";

export function EditorialHero({eyebrow,title,text,href,label,festive=false}:{eyebrow:string;title:string;text:string;href?:string;label?:string;festive?:boolean}){
 return <section className={`editorial-hero ${festive?"editorial-festive":""}`}><Image src={festive?"/storefront/emerald-christmas.webp":"/storefront/ivory-editorial.webp"} alt="" fill priority sizes="100vw" className="editorial-background"/><div className="editorial-copy"><p className="store-eyebrow">{eyebrow}</p><h1>{title}</h1><p>{text}</p>{href&&label?<Link className="store-button" href={href}>{label}<ArrowRight size={17}/></Link>:null}</div></section>;
}
export function ServiceStrip(){return <section className="editorial-services" aria-label="Comprar com confiança">{[{icon:MapPin,title:"Entrega em mão",text:"Ilha Terceira"},{icon:Truck,title:"Envios CTT",text:"Açores, Madeira e Continente"},{icon:CreditCard,title:"Pagamento",text:"MBWay ou transferência"},{icon:BadgeCheck,title:"Produtos originais",text:"Marcas de confiança"},{icon:Headphones,title:"Apoio próximo",text:"Fale connosco por WhatsApp"}].map(({icon:Icon,title,text})=><div key={title}><Icon/><span><strong>{title}</strong><small>{text}</small></span></div>)}</section>;}
export function GiftRibbon(){return <Link className="editorial-gift-ribbon" href="/kits"><Gift size={37}/><h2>Ideias de presentes</h2><p>Encontre uma fragrância para quem mais importa.</p><span className="store-button">Explorar kits<ArrowRight size={17}/></span></Link>;}
