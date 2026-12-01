"use client";

import Link from "next/link";
import Image from "next/image";
import {usePathname} from "next/navigation";
import {useEffect,useRef,useState} from "react";
import {BarChart3, Boxes, ChevronRight, CircleUserRound, FileSpreadsheet, FolderOpen, Heart, House, LogOut, MessageSquare, PackageSearch, Store, Tags, ClipboardList, Ellipsis, Menu, X, ShoppingCart, Truck, Users, Settings, ArrowUpRight, Sparkles} from "lucide-react";
import {AdminNotifications} from "./admin-notifications";
import {logoutAdmin} from "@/actions/admin";
import {useAdminAccess} from "./admin-access";

type Item={href:string;label:string;icon:React.ComponentType<{className?:string}>};
const sections:{label:string;items:Item[]}[]=[
 {label:"O seu negócio",items:[{href:"/admin",label:"Dashboard",icon:House},{href:"/admin/stock?view=new-sale",label:"Registar venda",icon:ShoppingCart},{href:"/admin/stock?view=sales&period=all",label:"Estado das vendas",icon:ClipboardList}]},
 {label:"Gestão comercial",items:[{href:"/admin/stock?view=stock",label:"Gerir stock",icon:Boxes},{href:"/admin/precos",label:"Comparar preços",icon:Tags},{href:"/admin/encomendas-fornecedores",label:"Encomendas a fornecedores",icon:Truck},{href:"/admin/fornecedores",label:"Fornecedores",icon:Store},{href:"/admin/clientes",label:"Clientes",icon:Users},{href:"/admin/relatorios",label:"Excel e relatórios",icon:FileSpreadsheet},{href:"/admin/estatisticas",label:"Estatísticas",icon:BarChart3}]},
 {label:"Catálogo e loja",items:[{href:"/admin/produtos",label:"Produtos",icon:PackageSearch},{href:"/admin/descontos",label:"Descontos",icon:Tags},{href:"/admin/marcas",label:"Marcas",icon:Tags},{href:"/admin/categorias",label:"Categorias",icon:FolderOpen},{href:"/admin/tipos-produto",label:"Tipos de produto",icon:Boxes},{href:"/admin/loja",label:"Página inicial",icon:House},{href:"/admin/desejos",label:"Desejos",icon:Heart},{href:"/admin/comentarios",label:"Comentários",icon:MessageSquare},{href:"/admin/sobre-nos",label:"Sobre Nós",icon:Store}]},
 {label:"Administração",items:[{href:"/admin/definicoes",label:"Definições",icon:Settings}]}
];

export function AdminShell({title,description,children}:{title:string;description:string;children:React.ReactNode}){
 const access=useAdminAccess();const pathname=usePathname();const [currentUrl,setCurrentUrl]=useState(pathname);const [ready,setReady]=useState(false);const drawer=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const sync=()=>{setCurrentUrl(window.location.pathname+window.location.search);setReady(true);};const timer=setTimeout(sync,0);window.addEventListener("popstate",sync);window.addEventListener("admin-view-change",sync);return()=>{clearTimeout(timer);window.removeEventListener("popstate",sync);window.removeEventListener("admin-view-change",sync);};},[pathname]);
 const active=(href:string)=>{if(href==="/admin")return pathname==="/admin";if(href.startsWith("/admin/stock?")){return pathname==="/admin/stock"&&(new URLSearchParams(currentUrl.split("?")[1]).get("view")??"stock")===new URLSearchParams(href.split("?")[1]).get("view");}return pathname===href||pathname.startsWith(href+"/");};
 const navigate=(href:string)=>{setCurrentUrl(href);drawer.current?.close();};
 const visibleAccess=ready?access:null;
 const allSections=visibleAccess?.role==="SUPERADMIN"?sections.map(s=>s.label==="Administração"?{...s,items:[...s.items,{href:"/admin/utilizadores",label:"Utilizadores",icon:CircleUserRound}]}:s):sections;
 const current=allSections.flatMap(s=>s.items).find(i=>active(i.href));const PageIcon=current?.icon??Sparkles;
 const nav=(mobile=false)=><nav className="premium-navigation" aria-label={mobile?"Navegação móvel do admin":"Navegação do admin"}>{allSections.map((section,index)=><section key={section.label} className={index===2?"nav-secondary":""}><h2>{section.label}</h2>{section.items.map(({href,label,icon:Icon})=><Link key={href} href={href} onClick={()=>navigate(href)} aria-current={active(href)?"page":undefined}><span className="nav-icon"><Icon/></span><span>{label}</span>{active(href)?<ChevronRight className="nav-chevron"/>:null}</Link>)}</section>)}</nav>;
 const identity=<Link href="/admin" className="premium-brand" onClick={()=>navigate("/admin")}><Image src="/logo-9-ilhas.svg" alt="Perfumaria 9 Ilhas" width={180} height={72} priority unoptimized/><span>GESTÃO DO NEGÓCIO</span></Link>;
 const user=<div className="premium-user"><span className="user-avatar">{(visibleAccess?.name??"9").slice(0,1)}</span><span><strong>{visibleAccess?.name??"Admin 9 Ilhas"}</strong><small>{!ready?"Área de administração":visibleAccess?.role==="SUPERADMIN"?"Superadmin · Conta protegida":"Administrador"}</small></span><form action={logoutAdmin}><button title="Terminar sessão" aria-label="Terminar sessão"><LogOut size={18}/></button></form></div>;
 return <div className="admin-app premium-admin" data-admin-ready={ready}>
  <aside className="premium-sidebar">{identity}{nav()}{user}</aside>
  <dialog ref={drawer} className="admin-menu-drawer" onClick={e=>{if(e.target===e.currentTarget)drawer.current?.close();}}><div className="drawer-inner"><button className="drawer-close" onClick={()=>drawer.current?.close()} aria-label="Fechar menu"><X size={21}/></button>{identity}{nav(true)}{user}</div></dialog>
  <div className="premium-main-column">
   <header className="premium-topbar"><div className="topbar-left"><button className="mobile-menu-toggle" onClick={()=>drawer.current?.showModal()} aria-label="Abrir menu de administração"><Menu size={22}/></button><span className="desktop-breadcrumb">Área de administração <ChevronRight size={13}/><strong>{title}</strong></span><Link className="mobile-brand" href="/admin"><Image src="/logo-9-ilhas.svg" alt="9 Ilhas Admin" width={118} height={48} priority unoptimized/></Link></div><div className="topbar-actions"><Link href="/" className="view-store"><Store size={17}/><span>Ver loja</span><ArrowUpRight size={14}/></Link><AdminNotifications/><Link href="/admin/definicoes" className="topbar-avatar" aria-label="Definições da conta"><CircleUserRound size={23}/></Link></div></header>
   <div className="premium-page-heading"><div className="page-heading-copy"><span className="page-title-icon"><PageIcon/></span><div><h1>{title}</h1><p>{description}</p></div></div><span className="admin-location"><span/>Ilha Terceira · Açores</span></div>
   <main className="premium-content">{children}</main>
  </div>
  <nav className="premium-bottom-nav" aria-label="Navegação principal mobile">{[{href:"/admin",label:"Início",icon:House},{href:"/admin/stock?view=sales&period=all",label:"Vendas",icon:ClipboardList},{href:"/admin/stock?view=stock",label:"Stock",icon:Boxes},{href:"/admin/produtos",label:"Produtos",icon:Tags},{href:"/admin/mais",label:"Mais",icon:Ellipsis}].map(({href,label,icon:Icon})=><Link key={label} href={href} aria-current={(label==="Mais"?!["/admin","/admin/stock","/admin/produtos"].includes(pathname):active(href)||label==="Vendas"&&currentUrl.includes("view=new-sale"))?"page":undefined} onClick={()=>navigate(href)}><Icon size={21}/><span>{label}</span></Link>)}</nav>
 </div>;
}
