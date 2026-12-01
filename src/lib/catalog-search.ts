import type { CatalogProduct } from "@/lib/types";

export function normalizeCatalogSearchText(value: string | null | undefined) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-PT")
    .replace(/\s+/g, " ")
    .trim();
}

export function productMatchesCatalogSearch(product: CatalogProduct, search: string) {
  const query = normalizeCatalogSearchText(search);
  if (!query) return true;

  // Match the visible identity consistently, including one- and two-letter queries.
  // Descriptions and inspirations must not bring unrelated names into the results.
  return [product.name, product.brand.name].some((field) =>
    normalizeCatalogSearchText(field).includes(query),
  );
}
