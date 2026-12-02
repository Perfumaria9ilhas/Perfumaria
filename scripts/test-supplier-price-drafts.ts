import assert from "node:assert/strict";
import {editSupplierPrice,supplierPriceChange,supplierPriceKey,parseSupplierPrice} from "../src/lib/supplier-price-drafts";

const created=editSupplierPrice("perfume","supplier-a","19,90");
assert.deepEqual(supplierPriceChange(created),{productId:"perfume",supplierId:"supplier-a",version:null,priceInCents:1990,freightInCents:0,discountBps:0,url:""});
const quote={productId:"perfume",supplierId:"supplier-b",version:7,priceInCents:3500,freightInCents:125,discountBps:750,url:"https://supplier.example/perfume"};
const edited=editSupplierPrice("perfume","supplier-b"," 24.15 ",quote);
assert.deepEqual(supplierPriceChange(edited),{...quote,priceInCents:2415});
const concurrent={...quote,version:8,priceInCents:9900,freightInCents:999};
const pending=editSupplierPrice("perfume","supplier-b","25,00",concurrent,edited);
assert.equal(pending.version,7);
assert.equal(pending.originalPriceInCents,3500);
assert.equal(supplierPriceChange(pending).freightInCents,125);
assert.notEqual(supplierPriceKey("perfume","supplier-a"),supplierPriceKey("perfume","supplier-b"));
for(const invalid of ["","-1","0","1,999","19 euros","1.000,00","1000000.01","Infinity"]){assert.throws(()=>parseSupplierPrice(invalid),Error,invalid);}
assert.equal(parseSupplierPrice("1000000,00"),100000000);
console.log("PASS supplier price drafts: new supplier/product pair, exact cents, existing terms, first-edit concurrency snapshot and invalid amounts");
