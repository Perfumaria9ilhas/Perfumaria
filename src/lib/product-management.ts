import { createHash } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import { productIdentity } from "./product-identity";
import { writeStockProduct } from "./stock-product-update";
import { slugify } from "./utils";

export class ProductSaveError extends Error {
  constructor(message: string, public existingProductId?: string) { super(message); }
}

type ProductData = Omit<Prisma.ProductUncheckedCreateInput, "id" | "slug" | "createdAt" | "updatedAt"> & {
  name: string; brandId: string; categoryId: string; productTypeId: string; sizeLabel: string;
  stock: number; priceInCents: number; salePriceInCents: number | null; active: boolean;
};

export async function persistProduct(db: Pick<PrismaClient, "$transaction">, input: {
  id?: string; version?: string; creationId?: string; data: ProductData;
}, actorId: string) {
  return db.$transaction(async (tx) => {
    // Serialise catalogue identity checks, including simultaneous creates by two admins.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('product-identities', 0))`;
    const creationId = input.creationId ? `product-${createHash("sha256").update(`${actorId}:${input.creationId}`).digest("hex")}` : undefined;
    if (!input.id && !creationId) throw new ProductSaveError("Atualize a página antes de criar o produto.");
    const id = input.id ?? creationId!;
    await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${id} FOR UPDATE`;
    const previous = await tx.product.findUnique({ where: { id } });
    if (input.id && !previous) throw new ProductSaveError("Este produto já não existe. Atualize a página.");
    if (!input.id && previous) {
      if (Object.entries(input.data).some(([key, value]) => previous[key as keyof typeof previous] !== value)) throw new ProductSaveError("Este formulário já criou um produto. Abra o produto existente para alterar os seus dados.", previous.id);
      return previous; // Retry/double submit must never create another record or overwrite an edit.
    }
    if (previous && previous.updatedAt.toISOString() !== input.version) throw new ProductSaveError("Este produto foi alterado entretanto. Atualize a página e reveja os valores antes de guardar.");

    if (!previous || productIdentity(previous) !== productIdentity(input.data)) {
      const candidates = await tx.product.findMany({ where: { brandId: input.data.brandId, productTypeId: input.data.productTypeId } });
      const duplicate = candidates.find((p) => p.id !== id && productIdentity(p) === productIdentity(input.data));
      if (duplicate) throw new ProductSaveError(`Já existe este produto com a mesma marca, tipo e capacidade${duplicate.active ? "" : " (inativo)"}. Edite o produto existente em vez de criar uma cópia.`, duplicate.id);
    }
    if (previous) {
      if (input.data.sizeLabel !== previous.sizeLabel && await tx.stockMovement.findFirst({ where: { productId: id, type: "SALE" }, select: { id: true } })) throw new ProductSaveError("Este produto tem vendas anteriores. Para outra capacidade, utilize um produto distinto; as vendas antigas mantêm a capacidade original.");
      // Reuse the stock CAS, capacity guard and immutable movement history.
      const updated = await writeStockProduct(tx, previous, {
        stock: input.data.stock, priceInCents: input.data.priceInCents,
        salePriceInCents: input.data.salePriceInCents, sizeLabel: input.data.sizeLabel, active: input.data.active,
      }, `Edição do produto · ${actorId}`);
      return tx.product.update({ where: { id }, data: {
        ...input.data, ...(!input.data.active ? { homeFeatured: false } : {}),
        updatedAt: new Date(Math.max(Date.now(), updated.updatedAt.getTime() + 1)),
      } });
    }
    const baseSlug = slugify(input.data.name) || "produto";
    let slug = baseSlug;
    for (let suffix = 2; await tx.product.findUnique({ where: { slug }, select: { id: true } }); suffix++) slug = `${baseSlug}-${suffix}`;
    return tx.product.create({ data: { ...input.data, id, slug } });
  }, { maxWait: 10000, timeout: 20000 });
}

export async function deleteProductWithoutHistory(db: Pick<PrismaClient, "$transaction">, id: string) {
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${id} FOR UPDATE`;
    const history = await tx.product.findUnique({ where: { id }, select: { _count: { select: { stockMovements: true, orderItems: true, favorites: true, supplierQuotes:true,purchaseItems:true } } } });
    if (!history) throw new ProductSaveError("Este produto já não existe.");
    if (Object.values(history._count).some(Boolean)) throw new ProductSaveError("Este produto tem histórico, encomendas, preços de fornecedores ou favoritos. Desative-o em vez de o eliminar para preservar os dados.");
    await tx.product.delete({ where: { id } });
  });
}

export async function deleteUnusedProductGroup(db: Pick<PrismaClient, "$transaction">, kind: "brand" | "category", id: string) {
  await db.$transaction(async (tx) => {
    if (kind === "brand") await tx.$queryRaw`SELECT "id" FROM "Brand" WHERE "id" = ${id} FOR UPDATE`;
    else await tx.$queryRaw`SELECT "id" FROM "Category" WHERE "id" = ${id} FOR UPDATE`;
    const count = await tx.product.count({ where: kind === "brand" ? { brandId: id } : { categoryId: id } });
    if (count) throw new ProductSaveError("Existem produtos associados. Reatribua-os antes de eliminar esta marca ou categoria; nenhum produto foi apagado.");
    if (kind === "brand") await tx.brand.delete({ where: { id } });
    else await tx.category.delete({ where: { id } });
  });
}
