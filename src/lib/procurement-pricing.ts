export function quoteCost(q:{priceInCents:number;discountBps:number;freightInCents:number}){return Math.round(q.priceInCents*(10000-q.discountBps)/10000)+q.freightInCents;}
