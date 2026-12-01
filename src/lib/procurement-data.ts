import {requireAdmin} from './auth';
import {prisma} from './prisma';
import {getSaleAccounts} from './sale-accounts';
export async function getBuyingProducts(withReservations=false){await requireAdmin();const products=await prisma.product.findMany({select:{id:true,sku:true,name:true,imageUrl:true,sizeLabel:true,stock:true,lowStockAlert:true,priceInCents:true,brand:{select:{name:true}},category:{select:{name:true}}},orderBy:{name:'asc'}});if(!withReservations)return products;const sales=await getSaleAccounts();const reserved=new Map<string,number>();for(const sale of sales)for(const item of sale.items)if(!/decant/i.test(item.notes??''))reserved.set(item.productId,(reserved.get(item.productId)??0)+item.undelivered);return products.map(p=>({...p,reserved:reserved.get(p.id)??0}));}
