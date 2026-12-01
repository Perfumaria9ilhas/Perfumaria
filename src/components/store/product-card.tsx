"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { FavoriteButton } from "@/components/providers/favorites-provider";
import { formatPrice } from "@/lib/format";
import type { CatalogProduct } from "@/lib/types";
import {Check,Clock3,ShoppingBag} from "lucide-react";
import {useCart} from "@/components/providers/cart-provider";
import {buildCartLineId,getProductBottleSizeLabel,getProductSizeLabel,getDecantPriceInCents,type ProductSizeValue} from "@/lib/product-sizes";

export function ProductCard({ product, price, originalPrice, children, onOpen, priority = false,dailyBadge=true }: {
  product: CatalogProduct; price?: number; originalPrice?: number | null; children?: ReactNode; onOpen?: () => void; priority?: boolean;dailyBadge?:boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [size,setSize]=useState<ProductSizeValue>("100ml");const [added,setAdded]=useState(false);const {addItem}=useCart();
  const canChoose=product.category.slug==="perfumes-arabes"&&["edp","edt","parfum","extrait","elixir","eau-de-parfum","extrait-de-parfum","oleo-perfumado"].includes(product.productType.slug);
  const bottlePrice = product.salePriceInCents && product.salePriceInCents < product.priceInCents ? product.salePriceInCents : product.priceInCents;
  const ownPrice=size==="100ml"?bottlePrice:(size==="5ml"?product.fiveMlPriceInCents:product.tenMlPriceInCents)??getDecantPriceInCents(product.decantBottlePriceInCents??bottlePrice,size);
  const ownOriginal=size==="100ml"?product.priceInCents:(size==="5ml"?product.fiveMlBasePriceInCents:product.tenMlBasePriceInCents)??getDecantPriceInCents(product.decantBottlePriceInCents??bottlePrice,size);
  const displayPrice = price ?? (children?bottlePrice:ownPrice);
  const previousPrice = originalPrice ?? (price === undefined ? children?product.priceInCents:ownOriginal : displayPrice);
  const badge = displayPrice < previousPrice ? `-${new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1 }).format((1 - displayPrice / previousPrice) * 100)}%${dailyBadge && (children || size === "100ml") && product.perfumeOfDay && product.dailyDiscountApplied !== false ? " · hoje" : ""}` : product.bestseller ? "Mais vendido" : product.featured ? "Em destaque" : null;
  return <article className="store-product-card">
    <div className="store-card-image">
      <Link href={`/catalogo?produto=${encodeURIComponent(product.slug)}`} scroll={false} onClick={onOpen} aria-label={`Ver ${product.name}`}>
        <Image src={!product.imageUrl || failed ? "/logo-9-ilhas.svg" : product.imageUrl} alt={product.name} fill sizes="(max-width: 639px) 45vw, (max-width: 1023px) 30vw, 260px" priority={priority} onError={() => setFailed(true)} className="object-contain" />
      </Link>
      {badge ? <span className={`store-badge ${badge==="Em destaque"?"store-badge-featured":""}`}>{badge}</span> : null}
      <FavoriteButton product={product} />
    </div>
    <div className="store-card-copy">
      <h3><Link href={`/catalogo?produto=${encodeURIComponent(product.slug)}`} scroll={false} onClick={onOpen}>{product.name}</Link></h3>
      <p className="store-card-brand">{product.brand.name}</p>
      <div className="store-card-price"><strong>{formatPrice(displayPrice)}</strong>{previousPrice > displayPrice ? <del>{formatPrice(previousPrice)}</del> : null}</div>
      <small className={`store-availability ${product.stock>0?"available":"reserve"}`}>{product.stock>0?<Check size={12}/>:<Clock3 size={12}/>} {product.stock>0?"Em stock":"Por reserva"}</small>
      {children??<>{canChoose?<div className="store-card-options" role="group" aria-label={`Tamanho de ${product.name}`}><button type="button" aria-pressed={size==="100ml"} onClick={()=>{setSize("100ml");setAdded(false);}}>{getProductBottleSizeLabel(product)}</button>{product.availableInFiveMl?<button type="button" aria-pressed={size==="5ml"} onClick={()=>{setSize("5ml");setAdded(false);}}>5 ml</button>:null}{product.availableInTenMl?<button type="button" aria-pressed={size==="10ml"} onClick={()=>{setSize("10ml");setAdded(false);}}>10 ml</button>:null}</div>:null}{product.stock>0?<button className="store-card-action" aria-label={`Adicionar ${product.name} ao carrinho`} onClick={()=>{addItem({id:buildCartLineId(product.id,size),productId:product.id,name:product.name,brand:product.brand.name,sizeLabel:size==="100ml"?getProductBottleSizeLabel(product):getProductSizeLabel(size),priceInCents:displayPrice,originalPriceInCents:previousPrice,imageUrl:product.imageUrl,stock:product.stock},1);setAdded(true);}}><ShoppingBag size={15}/>{added?"Adicionado":"Adicionar"}</button>:<Link className="store-card-action" href={`/catalogo?produto=${encodeURIComponent(product.slug)}`}>Ver disponibilidade</Link>}<span className="sr-only" role="status">{added?`${product.name} adicionado ao carrinho`:""}</span></>}
    </div>
  </article>;
}
