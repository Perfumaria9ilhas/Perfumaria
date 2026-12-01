import { createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
const cents=z.number().int().min(0).max(100000000);
const text=z.string().trim().max(2000);
const identity=z.object({requestId:z.string().uuid()});
const supplier=z.object({id:z.string().optional(),version:z.number().int().optional(),name:text.min(2),active:z.boolean(),details:z.record(z.string(),text)});
const quote=z.object({productId:z.string().min(1),supplierId:z.string().min(1),version:z.number().int().nullable(),priceInCents:cents.positive(),freightInCents:cents,discountBps:z.number().int().min(0).max(9999),url:z.union([z.literal(""),z.url().refine(v=>/^https?:/.test(v))])});
export const procurementCommand=z.discriminatedUnion("action",[
 identity.extend({action:z.literal("MINIMUM"),id:z.string(),version:z.iso.datetime(),minimum:z.number().int().nonnegative().max(100000)}),
 identity.extend({action:z.literal("SUPPLIER"),supplier}),
 identity.extend({action:z.literal("QUOTES"),quotes:z.array(quote).min(1).max(500)}),
 identity.extend({action:z.literal("ORDER"),orders:z.array(z.object({id:z.string().uuid(),supplierId:z.string(),paid:z.boolean(),status:z.enum(["DRAFT","ORDERED"]),orderedAt:z.iso.datetime(),freightInCents:cents,otherInCents:cents,discountInCents:cents,notes:text,items:z.array(z.object({productId:z.string(),quantity:z.number().int().positive().max(100000),unitPriceInCents:cents.positive()})).min(1).max(200)})).min(1).max(100)}),
 identity.extend({action:z.literal("UPDATE_ORDER"),id:z.string(),version:z.number().int(),status:z.enum(["DRAFT","ORDERED","PREPARING","SHIPPED","PARTIAL","RECEIVED","CANCELLED"]),paid:z.boolean(),carrier:text,tracking:text,expectedAt:z.iso.datetime().nullable()}),
 identity.extend({action:z.literal("RECEIVE"),id:z.string(),version:z.number().int(),items:z.array(z.object({id:z.string(),quantity:z.number().int().positive().max(100000)})).min(1).max(200)}),
 identity.extend({action:z.literal("STOCK"),id:z.string(),version:z.iso.datetime(),direction:z.enum(["ENTRY","EXIT"]),quantity:z.number().int().positive().max(100000),minimum:z.number().int().nonnegative().max(100000).optional(),reason:text.min(2),notes:text}),
]);
export async function executeProcurement(db:Pick<PrismaClient,"$transaction">,command:z.infer<typeof procurementCommand>,actorId:string,actorName?:string){
 const signature=createHash("sha256").update(JSON.stringify(command)).digest("hex");
 return db.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${command.requestId},0))`;
  const replay=await tx.procurementEvent.findUnique({where:{id:command.requestId}});
  if(replay){if(replay.signature!==signature||replay.actorId!==actorId)throw Error("O pedido já foi utilizado com outros dados.");return {replayed:true};}
  let entityId="catalogue";let previous:unknown=null;
  if(command.action==="SUPPLIER"){
   await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('suppliers',0))`;
   const s=command.supplier;if(s.id){const updated=await tx.supplier.updateMany({where:{id:s.id,version:s.version??-1},data:{name:s.name,active:s.active,details:s.details,version:{increment:1}}});if(updated.count!==1)throw Error("O fornecedor mudou. Atualize antes de guardar.");entityId=s.id;}
   else{const match=await tx.supplier.findFirst({where:{name:{equals:s.name,mode:"insensitive"}}});if(match)throw Error("Já existe um fornecedor com este nome.");entityId=(await tx.supplier.create({data:{name:s.name,active:s.active,details:s.details}})).id;}
  }
  if(command.action==="QUOTES"){
   await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('supplier-quotes',0))`;
   if(new Set(command.quotes.map(q=>q.supplierId+":"+q.productId)).size!==command.quotes.length)throw Error("Existem preços duplicados no lote.");
   previous=[];
   for(const q of command.quotes){const key={supplierId:q.supplierId,productId:q.productId};if(!(await tx.supplier.findUnique({where:{id:q.supplierId}}))?.active)throw Error("Fornecedor inativo ou inexistente.");const current=await tx.supplierQuote.findUnique({where:{supplierId_productId:key}});if((current?.version??null)!==q.version)throw Error("Um preço mudou entretanto. Atualize a comparação.");(previous as unknown[]).push(current);const data={priceInCents:q.priceInCents,freightInCents:q.freightInCents,discountBps:q.discountBps,url:q.url};await tx.supplierQuote.upsert({where:{supplierId_productId:key},create:{...key,...data},update:{...data,version:{increment:1}}});}
  }
  if(command.action==="ORDER"){
   for(const o of command.orders){if(new Set(o.items.map(i=>i.productId)).size!==o.items.length)throw Error("Agrupe as quantidades do mesmo produto.");const subtotal=o.items.reduce((s,i)=>s+i.quantity*i.unitPriceInCents,0);if(o.discountInCents>subtotal)throw Error("O desconto excede a mercadoria.");if(!(await tx.supplier.findUnique({where:{id:o.supplierId}}))?.active)throw Error("Fornecedor inativo ou inexistente.");await tx.purchaseOrder.create({data:{id:o.id,supplierId:o.supplierId,status:o.status,paid:o.paid,orderedAt:new Date(o.orderedAt),freightInCents:o.freightInCents,otherInCents:o.otherInCents,discountInCents:o.discountInCents,notes:o.notes,items:{create:o.items.map(i=>({...i,id:`${o.id}:${i.productId}`}))}}});}entityId=command.orders.map(o=>o.id).join(",");
  }
  if(command.action==="UPDATE_ORDER"||command.action==="RECEIVE"){
   entityId=command.id;await tx.$queryRaw`SELECT "id" FROM "PurchaseOrder" WHERE "id"=${command.id} FOR UPDATE`;
   const o=await tx.purchaseOrder.findUniqueOrThrow({where:{id:command.id},include:{items:true,supplier:{select:{name:true}}}});previous=o;
   if(o.version!==command.version)throw Error("A encomenda mudou. Atualize antes de continuar.");
   if(command.action==="UPDATE_ORDER"){
    if(o.status==="CANCELLED"||(o.status==="RECEIVED"&&command.status!=="RECEIVED"))throw Error("A encomenda está encerrada.");
    if(command.status==="RECEIVED"&&o.status!=="RECEIVED"||command.status==="PARTIAL"&&o.status!=="PARTIAL")throw Error("O estado de receção é calculado pelas unidades recebidas.");
    const ranks=["DRAFT","ORDERED","PREPARING","SHIPPED","PARTIAL","RECEIVED"];
    if(command.status!=="CANCELLED"&&ranks.indexOf(command.status)<ranks.indexOf(o.status))throw Error("Não é possível recuar o estado da encomenda.");
    if(command.status==="CANCELLED"&&o.items.some(i=>i.received>0))throw Error("Uma receção já registada exige devolução documentada; não pode ser anulada pelo estado.");
    await tx.purchaseOrder.update({where:{id:o.id},data:{status:command.status,paid:command.paid,carrier:command.carrier,tracking:command.tracking,expectedAt:command.expectedAt?new Date(command.expectedAt):null,version:{increment:1}}});
   }else{
    if(["DRAFT","CANCELLED","RECEIVED"].includes(o.status))throw Error("A encomenda não permite receções.");
    if(new Set(command.items.map(i=>i.id)).size!==command.items.length)throw Error("Linhas repetidas na receção.");
    const ids=o.items.map(i=>i.productId).sort();await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id"=ANY(${ids}::text[]) ORDER BY "id" FOR UPDATE`;
    const merchandise=o.items.reduce((s,i)=>s+i.quantity*i.unitPriceInCents,0);const extras=o.freightInCents+o.otherInCents-o.discountInCents;let preceding=0;
    const lineTotals=new Map(o.items.slice().sort((a,b)=>a.id.localeCompare(b.id)).map(i=>{const start=preceding;preceding+=i.quantity*i.unitPriceInCents;return[i.id,i.quantity*i.unitPriceInCents+Math.floor(extras*preceding/merchandise)-Math.floor(extras*start/merchandise)];}));
    for(const receipt of command.items){const i=o.items.find(i=>i.id===receipt.id);if(!i||receipt.quantity>i.quantity-i.received)throw Error("A quantidade excede as unidades por receber.");const p=await tx.product.findUniqueOrThrow({where:{id:i.productId}});const lineTotal=lineTotals.get(i.id)!;const acquisition=Math.floor(lineTotal*(i.received+receipt.quantity)/i.quantity)-Math.floor(lineTotal*i.received/i.quantity);const resultingStock=p.stock+receipt.quantity;if(resultingStock>2147483647)throw Error("Stock demasiado elevado.");await tx.product.update({where:{id:p.id},data:{stock:resultingStock,purchaseCostInCents:Math.round(acquisition/receipt.quantity)}});await tx.stockMovement.create({data:{productId:p.id,type:"ENTRY",reason:"MANUAL",quantity:receipt.quantity,previousStock:p.stock,resultingStock,unitCostInCents:Math.round(acquisition/receipt.quantity),supplier:o.supplier.name,notes:`Receção encomenda ${o.id} · custo total ${acquisition} cêntimos · ${actorId} · ${command.requestId}`}});await tx.purchaseItem.update({where:{id:i.id},data:{received:{increment:receipt.quantity}}});}
    const items=await tx.purchaseItem.findMany({where:{orderId:o.id}});await tx.purchaseOrder.update({where:{id:o.id},data:{status:items.every(i=>i.received===i.quantity)?"RECEIVED":"PARTIAL",version:{increment:1}}});
   }
  }
  if(command.action==="MINIMUM"){entityId=command.id;const changed=await tx.product.updateMany({where:{id:command.id,updatedAt:new Date(command.version)},data:{lowStockAlert:command.minimum}});if(changed.count!==1)throw Error("O produto mudou entretanto. Atualize a página.");}
  if(command.action==="STOCK"){
   entityId=command.id;await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id"=${command.id} FOR UPDATE`;const p=await tx.product.findUniqueOrThrow({where:{id:command.id}});if(p.updatedAt.toISOString()!==command.version)throw Error("O stock mudou entretanto. Atualize a página.");const next=p.stock+(command.direction==="ENTRY"?command.quantity:-command.quantity);if(next<0||next>2147483647)throw Error("A quantidade excede o stock disponível.");await tx.product.update({where:{id:p.id},data:{stock:next,...(command.minimum!==undefined?{lowStockAlert:command.minimum}:{})}});await tx.stockMovement.create({data:{productId:p.id,type:command.direction==="ENTRY"?"ENTRY":"ADJUSTMENT",reason:"MANUAL",quantity:command.quantity,previousStock:p.stock,resultingStock:next,unitCostInCents:p.purchaseCostInCents,notes:`[gestao:${command.requestId}] ${command.reason} · ${command.notes} · ${actorName??actorId}`}});
  }
  await tx.procurementEvent.create({data:{id:command.requestId,entityId,kind:command.action,actorId,signature,data:JSON.parse(JSON.stringify({previous,command,actorName:actorName??actorId})) as Prisma.InputJsonValue}});return {success:true,entityId};
 },{maxWait:10000,timeout:60000});
}
