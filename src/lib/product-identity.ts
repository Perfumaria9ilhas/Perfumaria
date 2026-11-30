type ProductIdentity = { name: string; brandId: string; productTypeId: string; sizeLabel: string };

export function productIdentity(product: ProductIdentity) {
  const normalize = (value: string) => value.normalize("NFKC").toLocaleLowerCase("pt-PT").replace(/\s+/g, "");
  return JSON.stringify([normalize(product.name), product.brandId, product.productTypeId, normalize(product.sizeLabel)]);
}
