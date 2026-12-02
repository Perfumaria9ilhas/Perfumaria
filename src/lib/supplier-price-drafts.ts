import type {SupplierQuote} from "@prisma/client";

type PriceSnapshot = Pick<SupplierQuote,"productId"|"supplierId"|"version"|"priceInCents"|"freightInCents"|"discountBps"|"url">;
export type SupplierPriceDraft = Omit<PriceSnapshot,"priceInCents"|"version"> & {
  version:number|null;
  originalPriceInCents:number|null;
  value:string;
};
export const supplierPriceKey=(productId:string,supplierId:string)=>JSON.stringify([productId,supplierId]);

export function editSupplierPrice(productId:string,supplierId:string,value:string,quote?:PriceSnapshot,previous?:SupplierPriceDraft):SupplierPriceDraft {
  // Keep the first snapshot: a refresh must not silently accept another admin's edit.
  return previous?{...previous,value}:{productId,supplierId,value,version:quote?.version??null,originalPriceInCents:quote?.priceInCents??null,freightInCents:quote?.freightInCents??0,discountBps:quote?.discountBps??0,url:quote?.url??""};
}
export function parseSupplierPrice(value:string) {
  const text=value.trim();
  if(!/^\d+(?:[.,]\d{1,2})?$/.test(text))throw Error("Introduza um preço válido, por exemplo 19,90.");
  const cents=Math.round(Number(text.replace(",","."))*100);
  if(!Number.isSafeInteger(cents)||cents<=0||cents>100000000)throw Error("O preço deve ser superior a zero e não pode exceder 1 000 000,00 €.");
  return cents;
}
export function supplierPriceChange(draft:SupplierPriceDraft) {
  return {productId:draft.productId,supplierId:draft.supplierId,version:draft.version,priceInCents:parseSupplierPrice(draft.value),freightInCents:draft.freightInCents,discountBps:draft.discountBps,url:draft.url};
}
export function validSupplierPrice(value:string){try{parseSupplierPrice(value);return true;}catch{return false;}}
