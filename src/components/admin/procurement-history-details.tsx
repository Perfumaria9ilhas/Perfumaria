import {formatPrice} from '@/lib/format';
type Named={id:string;name:string};
type Change={productId:string;supplierId:string;priceInCents:number;freightInCents:number;discountBps:number};
export const procurementEventLabels:Record<string,string>={QUOTES:'Preços de fornecedores',SUPPLIER:'Ficha de fornecedor',ORDER:'Criação de encomendas',UPDATE_ORDER:'Estado da encomenda',RECEIVE:'Receção de mercadoria',STOCK:'Movimento de stock',MINIMUM:'Limite mínimo',IMPORT:'Importação Excel',CANCEL_SALE:'Cancelamento de venda'};
export function ProcurementHistoryDetails({data,products,suppliers}:{data:unknown;products:Named[];suppliers:Named[]}){
 const record=data as {previous?:Change[];command?:{quotes?:Change[];supplier?:{name:string};items?:{quantity:number}[];orders?:unknown[];notes?:string;reason?:string}};
 const command=record?.command;
 if(Array.isArray(command?.quotes))return <div className="space-y-2">{command.quotes.map((q,index)=>{const before=Array.isArray(record.previous)?record.previous.find(p=>p?.productId===q.productId&&p.supplierId===q.supplierId):undefined;return <div key={index} className="rounded-xl border bg-white p-3 text-sm"><strong>{products.find(p=>p.id===q.productId)?.name??'Produto arquivado'}</strong><p>{suppliers.find(s=>s.id===q.supplierId)?.name??'Fornecedor arquivado'}</p><p>Preço base: {before?formatPrice(before.priceInCents):'Sem registo anterior'} → {formatPrice(q.priceInCents)}</p><p>Portes estimados por unidade: {formatPrice(q.freightInCents)} · Desconto comercial: {(q.discountBps/100).toLocaleString('pt-PT')}%</p></div>;})}</div>;
 if(command?.supplier)return <p>Dados comerciais e estado de {command.supplier.name} guardados.</p>;
 if(command?.orders)return <p>{command.orders.length} encomenda(s) criada(s). A criação não adiciona unidades ao stock.</p>;
 if(command?.items)return <p>{command.items.reduce((s,i)=>s+i.quantity,0)} unidade(s) registada(s) neste movimento.</p>;
 return <p>Alteração registada no histórico. Consulte a respetiva ficha ou encomenda para os detalhes operacionais.</p>;
}
