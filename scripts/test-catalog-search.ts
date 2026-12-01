import assert from "node:assert/strict";
import {normalizeCatalogSearchText, productMatchesCatalogSearch} from "../src/lib/catalog-search";
import type {CatalogProduct} from "../src/lib/types";

const product = {
  name: "9PM Night Out",
  brand: {name: "Áfnan"},
  description: "Yara, baunilha e notas florais para mulher.",
  inspiredBy: "Asad",
  audience: "FEMININO",
} as CatalogProduct;

assert.equal(normalizeCatalogSearchText("  ÁFNAN\t Night   Out  "), "afnan night out");
for (const query of ["", "  ", "9", "p", "pm", "9pm", "night", "NIGHT  OUT", "out", "afnan", "ÁFNAN"]) {
  assert(productMatchesCatalogSearch(product, query), `Expected a visible name/brand match: ${query}`);
}
for (const query of ["Yara", "Asad", "baunilha", "florais", "mulher", "feminino", "Lattafa", "Night XX Out"]) {
  assert(!productMatchesCatalogSearch(product, query), `Unrelated metadata must not match: ${query}`);
}
console.log("PASS catalog search: literal name/brand contains, short queries, accents, case, whitespace and unrelated metadata");
