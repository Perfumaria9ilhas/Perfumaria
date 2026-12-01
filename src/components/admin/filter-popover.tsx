"use client";
import {useEffect,useId,useRef,useState,type ReactNode} from "react";
import {SlidersHorizontal,X} from "lucide-react";

/** Same filter controls at every width; only their presentation changes. */
export function FilterPopover({children}:{children:ReactNode}){
 const [open,setOpen]=useState(false);const root=useRef<HTMLDivElement>(null);const button=useRef<HTMLButtonElement>(null);const id=useId();
 useEffect(()=>{
  if(!open)return;
  const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setOpen(false);};
  const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"){setOpen(false);button.current?.focus();}};
  document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);
  return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};
 },[open]);
 return <div ref={root} className="admin-filter-popover"><button ref={button} className="filter-popover-toggle" type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}>{open?<X size={15}/>:<SlidersHorizontal size={15}/>}Filtros</button><div id={id} className="admin-filter-fields" data-open={open}>{children}</div></div>;
}
