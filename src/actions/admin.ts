"use server";

import { saveUploadedImage } from "@/lib/image-storage";
import { ProductAudience, ProductConcentration, StockMovementType } from "@prisma/client";
import { deleteUnusedProductGroup, deleteProductWithoutHistory, persistProduct, ProductSaveError } from "@/lib/product-management";
import { after } from "next/server";
import { notifyAdminSafely } from "@/lib/admin-push";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hash } from "bcryptjs";
import {
  clearCustomerSession,
  clearSession,
  createCustomerSession,
  createSession,
  getCurrentCustomer,
  requireAdmin,
  validateAdminCredentials,
  validateCustomerCredentials,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(6),
});

const brandSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2),
  origin: z.string().optional(),
});

const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2),
  description: z.string().optional(),
});

const productTypeSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2),
});

const defaultProductImage = "";

const productSchema = z.object({
  sku:z.string().trim().max(80).optional(),
  id: z.string().optional(),
  version: z.string().datetime().optional(),
  creationId: z.string().uuid().optional(),
  name: z.string().trim().min(2),
  brandId: z.string().min(1),
  categoryId: z.string().min(1),
  description: z.string().min(10),
  inspiredBy: z.string().optional(),
  durationLabel: z.string().optional(),
  sizeLabel: z.string().trim().min(1).max(40),
  priceInEuros: z.string().min(1),
  salePriceInEuros: z.string().optional().nullable(),
  stock: z.coerce.number().int().min(0),
  audience: z.nativeEnum(ProductAudience),
  productTypeId: z.string().min(1),
  availableInFiveMl: z.boolean().default(false),
  availableInTenMl: z.boolean().default(false),
  active: z.boolean().default(false),
  featured: z.boolean().default(false),
  bestseller: z.boolean().default(false),
});

const stockSettingsSchema = z.object({
  productId: z.string().min(1),
  stock: z.coerce.number().int().min(0),
  purchaseCostInEuros: z.string().optional().default(""),
  lowStockAlert: z.coerce.number().int().min(0),
  stockNotes: z.string().optional().default(""),
});

const stockMovementSchema = z.object({
  productId: z.string().min(1),
  type: z.nativeEnum(StockMovementType),
  quantity: z.coerce.number().int().positive(),
  unitCostInEuros: z.string().optional().default(""),
  notes: z.string().optional().default(""),
});

const settingsSchema = z.object({
  storeName: z.string().min(2),
  heroTitle: z.string().min(4),
  heroDescription: z.string().min(10),
  heroPrimaryButtonLabel: z.string().min(2),
  heroSecondaryButtonLabel: z.string().min(2),
  heroBenefitOne: z.string().min(2),
  heroBenefitTwo: z.string().min(2),
  heroBenefitThree: z.string().min(2),
  heroBenefitFour: z.string().min(2),
  homeFeaturedEyebrow: z.string().min(2),
  homeFeaturedTitle: z.string().min(4),
  homeFeaturedDescription: z.string().min(10),
  homeFeaturedButtonLabel: z.string().min(2),
  homeDecantsEyebrow: z.string().min(2),
  homeDecantsTitle: z.string().min(4),
  homeDecantsDescription: z.string().min(10),
  homeDecantsButtonLabel: z.string().min(2),
  homeWhyChooseEyebrow: z.string().min(2),
  homeWhyChooseTitle: z.string().min(4),
  whyChooseItemOneTitle: z.string().min(2),
  whyChooseItemOneText: z.string().min(2),
  whyChooseItemTwoTitle: z.string().min(2),
  whyChooseItemTwoText: z.string().min(2),
  whyChooseItemThreeTitle: z.string().min(2),
  whyChooseItemThreeText: z.string().min(2),
  whyChooseItemFourTitle: z.string().min(2),
  whyChooseItemFourText: z.string().min(2),
  whyChooseItemFiveTitle: z.string().min(2),
  whyChooseItemFiveText: z.string().min(2),
  homeTestimonialsEyebrow: z.string().min(2),
  homeTestimonialsTitle: z.string().min(4),
  catalogTitle: z.string().min(4),
  catalogIntro: z.string().min(10),
  footerDescription: z.string().min(10),
  instagramUrl: z.string().optional(),
  facebookUrl: z.string().optional(),
  tiktokUrl: z.string().optional(),
});

const aboutSettingsSchema = z.object({
  contactTitle: z.string().min(4),
  contactIntro: z.string().min(10),
  location: z.string().min(2),
  phone: z.string().min(6),
  whatsappNumber: z.string().min(6),
  whatsappLabel: z.string().min(2),
  openingHours: z.string().min(4),
  contactEmail: z.string().optional(),
});

const customerAccountSchema = z
  .object({
    firstName: z.string().min(2),
    lastName: z.string().min(2),
    email: z.email(),
    phone: z.string().min(6),
    address: z.string().min(6),
    password: z.string().min(6),
    confirmPassword: z.string().min(6),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "As palavras-passe não coincidem.",
    path: ["confirmPassword"],
  });

const customerLoginSchema = z.object({
  email: z.email(),
  password: z.string().min(6),
});

const orderStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["novo", "confirmado", "pago", "enviado", "entregue", "cancelado"]),
});

const storeReviewSchema = z.object({
  name: z.string().min(2).max(60),
  rating: z.coerce.number().int().min(0).max(5),
  comment: z.string().min(6).max(500),
});

function normalizeCustomerEmail(email: string) {
  return email.trim().toLowerCase();
}

function parseEuroPriceToCents(value?: null | string) {
  const normalized = value?.trim().replace("€", "").replace(/\s+/g, "").replace(",", ".");

  if (!normalized) {
    return null;
  }

  const parsed = Number(normalized);

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error("Preço inválido");
  }

  return Math.round(parsed * 100);
}

function getLegacyConcentrationForProductTypeName(name: string) {
  const normalized = name.trim().toUpperCase();

  if (normalized === "EDT") {
    return ProductConcentration.EDT;
  }

  if (normalized === "PARFUM") {
    return ProductConcentration.PARFUM;
  }

  if (normalized === "EXTRAIT") {
    return ProductConcentration.EXTRAIT;
  }

  if (normalized === "ELIXIR") {
    return ProductConcentration.ELIXIR;
  }

  return ProductConcentration.EDP;
}

export async function loginAdmin(formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    redirect("/admin/login?error=1");
  }

  const user = await validateAdminCredentials(parsed.data.email, parsed.data.password);

  if (!user) {
    redirect("/admin/login?error=1");
  }

  await clearCustomerSession();
  await createSession({
    sub: user.id,
    email: user.email,
    name: user.name,
  });

  redirect("/admin");
}

export async function logoutAdmin() {
  await clearSession();
  await clearCustomerSession();
  redirect("/admin/login");
}

export async function saveBrand(formData: FormData) {
  await requireAdmin();

  const parsed = brandSchema.parse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    origin: formData.get("origin") || undefined,
  });

  const slug = slugify(parsed.name);

  if (parsed.id) {
    await prisma.brand.update({
      where: { id: parsed.id },
      data: {
        name: parsed.name,
        origin: parsed.origin,
        slug,
      },
    });
  } else {
    await prisma.brand.create({
      data: {
        name: parsed.name,
        origin: parsed.origin,
        slug,
      },
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/marcas");
  revalidatePath("/catalogo");
}

export async function deleteBrand(formData: FormData) {
  await requireAdmin();
  const id = z.string().parse(formData.get("id"));
  await deleteUnusedProductGroup(prisma, "brand", id);
  revalidatePath("/admin");
  revalidatePath("/admin/marcas");
  revalidatePath("/catalogo");
}

export async function saveCategory(formData: FormData) {
  await requireAdmin();

  const parsed = categorySchema.parse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    description: formData.get("description") || undefined,
  });

  const slug = slugify(parsed.name);

  if (parsed.id) {
    await prisma.category.update({
      where: { id: parsed.id },
      data: {
        name: parsed.name,
        description: parsed.description,
        slug,
      },
    });
  } else {
    await prisma.category.create({
      data: {
        name: parsed.name,
        description: parsed.description,
        slug,
      },
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/categorias");
  revalidatePath("/catalogo");
}

export async function deleteCategory(formData: FormData) {
  await requireAdmin();
  const id = z.string().parse(formData.get("id"));
  await deleteUnusedProductGroup(prisma, "category", id);
  revalidatePath("/admin");
  revalidatePath("/admin/categorias");
  revalidatePath("/catalogo");
}

export async function saveProductType(formData: FormData) {
  await requireAdmin();

  const parsed = productTypeSchema.parse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
  });

  const slug = slugify(parsed.name);

  if (parsed.id) {
    await prisma.productType.update({
      where: { id: parsed.id },
      data: {
        name: parsed.name,
        slug,
      },
    });
  } else {
    await prisma.productType.create({
      data: {
        name: parsed.name,
        slug,
      },
    });
  }

  revalidatePath("/admin/produtos");
  revalidatePath("/admin/tipos-produto");
}

export async function deleteProductType(formData: FormData) {
  await requireAdmin();
  const id = z.string().parse(formData.get("id"));

  const replacementId = formData.get("replacementId")?.toString().trim();
  await prisma.$transaction(async (tx) => {
    const productsUsingType = await tx.product.count({ where: { productTypeId: id } });
    if (productsUsingType > 0) {
      if (!replacementId || replacementId === id) {
        throw new Error("Escolha outro tipo para os produtos associados antes de remover.");
      }
      const replacement = await tx.productType.findUnique({ where: { id: replacementId } });
      if (!replacement) throw new Error("O tipo de destino já não existe. Atualize a página.");
      await tx.product.updateMany({
        where: { productTypeId: id },
        data: {
          productTypeId: replacement.id,
          concentration: getLegacyConcentrationForProductTypeName(replacement.name),
        },
      });
    }
    await tx.productType.delete({ where: { id } });
  });

  revalidatePath("/admin/produtos");
  revalidatePath("/admin/tipos-produto");
  revalidatePath("/catalogo");
  revalidatePath("/", "layout");
}

export async function saveProduct(_state: { error: string; existingProductId?: string }, formData: FormData): Promise<{ error: string; existingProductId?: string }> {
  const admin = await requireAdmin();
  try {

    const imageFile = formData.get("imageFile");
    const currentImageUrl = formData.get("currentImageUrl")?.toString().trim() ?? "";

    const parsed = productSchema.parse({
      id: formData.get("id") || undefined,
      sku:formData.get("sku")?.toString()||undefined,
      version: formData.get("version") || undefined,
      creationId: formData.get("creationId") || undefined,
      name: formData.get("name"),
      brandId: formData.get("brandId"),
      categoryId: formData.get("categoryId"),
      description: formData.get("description"),
      inspiredBy: formData.get("inspiredBy") || undefined,
      durationLabel: formData.get("durationLabel") || undefined,
      sizeLabel: formData.get("sizeLabel"),
      priceInEuros: formData.get("priceInEuros"),
      salePriceInEuros: formData.get("salePriceInEuros") || undefined,
      stock: formData.get("stock"),
      audience: formData.get("audience"),
      productTypeId: formData.get("productTypeId"),
      availableInFiveMl: formData.get("availableInFiveMl") === "on",
      availableInTenMl: formData.get("availableInTenMl") === "on",
      active: formData.get("active") === "on",
      featured: formData.get("featured") === "on",
      bestseller: formData.get("bestseller") === "on",
    });

    const productType = await prisma.productType.findUnique({
      where: { id: parsed.productTypeId },
      select: { name: true },
    });

    if (!productType) {
      throw new ProductSaveError("Tipo de produto não encontrado.");
    }

    const parseProductPrice = (value: string) => {
      if (!/^\d+(?:[.,]\d{1,2})?$/.test(value.trim())) throw new ProductSaveError("Introduza um preço válido, com até duas casas decimais.");
      const cents = Math.round(Number(value.trim().replace(",", ".")) * 100);
      if (!Number.isSafeInteger(cents) || cents > 2147483647) throw new ProductSaveError("O preço introduzido é demasiado elevado.");
      return cents;
    };
    const priceInCents = parseProductPrice(parsed.priceInEuros);
    const rawSalePriceInCents = parsed.salePriceInEuros?.trim() ? parseProductPrice(parsed.salePriceInEuros) : null;

    if (priceInCents <= 0) {
      throw new ProductSaveError("O preço base deve ser superior a zero.");
    }
    if (rawSalePriceInCents !== null && (rawSalePriceInCents <= 0 || rawSalePriceInCents >= priceInCents)) throw new ProductSaveError("O preço promocional deve ser superior a zero e inferior ao preço base.");

    const salePriceInCents =
      rawSalePriceInCents && rawSalePriceInCents < priceInCents
        ? rawSalePriceInCents
        : null;

    let finalImageUrl = currentImageUrl || defaultProductImage;

    if (typeof imageFile !== "string" && imageFile && imageFile.size > 0) {
      finalImageUrl = await saveUploadedImage(imageFile);
    }

    const data = {
      name: parsed.name,
      sku:parsed.sku||null,
      brandId: parsed.brandId,
      categoryId: parsed.categoryId,
      description: parsed.description,
      inspiredBy: parsed.inspiredBy?.toString().trim() || null,
      durationLabel: parsed.durationLabel?.toString().trim() || null,
      sizeLabel: parsed.sizeLabel.trim(),
      priceInCents,
      salePriceInCents,
      stock: parsed.stock,
      imageUrl: finalImageUrl,
      audience: parsed.audience,
      concentration: getLegacyConcentrationForProductTypeName(productType.name),
      productTypeId: parsed.productTypeId,
      availableInFiveMl: parsed.availableInFiveMl,
      availableInTenMl: parsed.availableInTenMl,
      active: parsed.active,
      featured: parsed.featured,
      bestseller: parsed.bestseller,
    };

    await persistProduct(prisma, { id: parsed.id, version: parsed.version, creationId: parsed.creationId, data }, admin.id!);
  } catch (error) {
    if (error instanceof ProductSaveError) return { error: error.message, existingProductId: error.existingProductId };
    if (error instanceof z.ZodError) return { error: "Reveja os campos obrigatórios: nome, descrição (mínimo 10 caracteres), marca, categoria, tipo, tamanho, preço e stock." };
    console.error("Product save failed", error instanceof Error ? error.name : "UnknownError");
    return { error: "Não foi possível guardar o produto. Os dados não foram substituídos. Tente novamente ou atualize a página." };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/produtos");
  revalidatePath("/admin/stock");
  after(notifyAdminSafely);
  revalidatePath("/catalogo");
  revalidatePath("/");
  redirect("/admin/produtos?saved=1");
}

export async function saveHomeFeaturedProducts(formData: FormData) {
  await requireAdmin();

  const productIds = [...new Set(formData.getAll("productIds").map(String).filter(Boolean))];
  if (productIds.length > 20) {
    throw new Error("Pode selecionar no máximo 20 produtos para a página inicial.");
  }

  const activeProducts = await prisma.product.findMany({
    where: { id: { in: productIds }, active: true },
    select: { id: true },
  });

  if (activeProducts.length !== productIds.length) {
    throw new Error("Apenas produtos ativos podem ser preferidos na página inicial.");
  }

  await prisma.$transaction([
    prisma.product.updateMany({
      where: { homeFeatured: true },
      data: { homeFeatured: false },
    }),
    prisma.product.updateMany({
      where: { id: { in: productIds }, active: true },
      data: { homeFeatured: true },
    }),
  ]);

  revalidatePath("/admin/produtos");
  revalidatePath("/");
  redirect("/admin/produtos?preferidos=guardados");
}

export async function deleteProduct(formData: FormData) {
  await requireAdmin();
  const id = z.string().parse(formData.get("id"));
  try {
    await deleteProductWithoutHistory(prisma, id);
  } catch (error) {
    if (error instanceof ProductSaveError) redirect(`/admin/produtos?editar=${encodeURIComponent(id)}&deleteBlocked=1#editar-produto`);
    throw error;
  }
  revalidatePath("/admin");
  revalidatePath("/admin/produtos");
  after(notifyAdminSafely);
  revalidatePath("/catalogo");
  revalidatePath("/");
}

export async function saveStockSettings(formData: FormData) {
  await requireAdmin();

  const parsed = stockSettingsSchema.parse({
    productId: formData.get("productId"),
    stock: formData.get("stock"),
    purchaseCostInEuros: formData.get("purchaseCostInEuros")?.toString() ?? "",
    lowStockAlert: formData.get("lowStockAlert"),
    stockNotes: formData.get("stockNotes")?.toString() ?? "",
  });

  const purchaseCostInCents = parseEuroPriceToCents(parsed.purchaseCostInEuros) ?? 0;

  await prisma.product.update({
    where: { id: parsed.productId },
    data: {
      stock: parsed.stock,
      purchaseCostInCents,
      lowStockAlert: parsed.lowStockAlert,
      stockNotes: parsed.stockNotes.trim() || null,
    },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/stock");
  after(notifyAdminSafely);
  redirect("/admin/stock?saved=1");
}

export async function saveStockMovement(formData: FormData) {
  await requireAdmin();

  const parsed = stockMovementSchema.parse({
    productId: formData.get("productId"),
    type: formData.get("type"),
    quantity: formData.get("quantity"),
    unitCostInEuros: formData.get("unitCostInEuros")?.toString() ?? "",
    notes: formData.get("notes")?.toString() ?? "",
  });

  const unitCostInCents = parseEuroPriceToCents(parsed.unitCostInEuros);

  await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: parsed.productId },
      select: { stock: true, purchaseCostInCents: true },
    });

    if (!product) {
      throw new Error("Produto não encontrado");
    }

    const previousStock = product.stock;
    const nextStock =
      parsed.type === StockMovementType.ENTRY
        ? previousStock + parsed.quantity
        : parsed.type === StockMovementType.SALE
          ? Math.max(0, previousStock - parsed.quantity)
          : parsed.quantity;

    await tx.product.update({
      where: { id: parsed.productId },
      data: {
        stock: nextStock,
        purchaseCostInCents:
          parsed.type === StockMovementType.ENTRY && unitCostInCents !== null
            ? unitCostInCents
            : product.purchaseCostInCents,
      },
    });

    await tx.stockMovement.create({
      data: {
        productId: parsed.productId,
        type: parsed.type,
        quantity: parsed.quantity,
        previousStock,
        resultingStock: nextStock,
        unitCostInCents,
        notes: parsed.notes.trim() || null,
      },
    });
  });

  revalidatePath("/admin");
  revalidatePath("/admin/stock");
  after(notifyAdminSafely);
  redirect("/admin/stock?moved=1");
}

export async function saveStoreSettings(formData: FormData) {
  await requireAdmin();

  const currentSettings = await prisma.storeSettings.findUnique({
    where: { id: "main" },
    select: {
      heroImageUrl: true,
      decantsImageUrl: true,
      contactTitle: true,
      contactIntro: true,
      location: true,
      phone: true,
      whatsappNumber: true,
      whatsappLabel: true,
      openingHours: true,
      contactEmail: true,
    },
  });

  const parsed = settingsSchema.parse({
    storeName: formData.get("storeName"),
    heroTitle: formData.get("heroTitle"),
    heroDescription: formData.get("heroDescription"),
    heroPrimaryButtonLabel: formData.get("heroPrimaryButtonLabel"),
    heroSecondaryButtonLabel: formData.get("heroSecondaryButtonLabel"),
    heroBenefitOne: formData.get("heroBenefitOne"),
    heroBenefitTwo: formData.get("heroBenefitTwo"),
    heroBenefitThree: formData.get("heroBenefitThree"),
    heroBenefitFour: formData.get("heroBenefitFour"),
    homeFeaturedEyebrow: formData.get("homeFeaturedEyebrow"),
    homeFeaturedTitle: formData.get("homeFeaturedTitle"),
    homeFeaturedDescription: formData.get("homeFeaturedDescription"),
    homeFeaturedButtonLabel: formData.get("homeFeaturedButtonLabel"),
    homeDecantsEyebrow: formData.get("homeDecantsEyebrow"),
    homeDecantsTitle: formData.get("homeDecantsTitle"),
    homeDecantsDescription: formData.get("homeDecantsDescription"),
    homeDecantsButtonLabel: formData.get("homeDecantsButtonLabel"),
    homeWhyChooseEyebrow: formData.get("homeWhyChooseEyebrow"),
    homeWhyChooseTitle: formData.get("homeWhyChooseTitle"),
    whyChooseItemOneTitle: formData.get("whyChooseItemOneTitle"),
    whyChooseItemOneText: formData.get("whyChooseItemOneText"),
    whyChooseItemTwoTitle: formData.get("whyChooseItemTwoTitle"),
    whyChooseItemTwoText: formData.get("whyChooseItemTwoText"),
    whyChooseItemThreeTitle: formData.get("whyChooseItemThreeTitle"),
    whyChooseItemThreeText: formData.get("whyChooseItemThreeText"),
    whyChooseItemFourTitle: formData.get("whyChooseItemFourTitle"),
    whyChooseItemFourText: formData.get("whyChooseItemFourText"),
    whyChooseItemFiveTitle: formData.get("whyChooseItemFiveTitle"),
    whyChooseItemFiveText: formData.get("whyChooseItemFiveText"),
    homeTestimonialsEyebrow: formData.get("homeTestimonialsEyebrow"),
    homeTestimonialsTitle: formData.get("homeTestimonialsTitle"),
    catalogTitle: formData.get("catalogTitle"),
    catalogIntro: formData.get("catalogIntro"),
    footerDescription: formData.get("footerDescription"),
    instagramUrl: formData.get("instagramUrl")?.toString().trim() || undefined,
    facebookUrl: formData.get("facebookUrl")?.toString().trim() || undefined,
    tiktokUrl: formData.get("tiktokUrl")?.toString().trim() || undefined,
  });

  const heroImageFile = formData.get("heroImageFile");
  const decantsImageFile = formData.get("decantsImageFile");
  let heroImageUrl = currentSettings?.heroImageUrl ?? null;
  let decantsImageUrl = currentSettings?.decantsImageUrl ?? null;

  if (typeof heroImageFile !== "string" && heroImageFile && heroImageFile.size > 0) {
    heroImageUrl = await saveUploadedImage(heroImageFile);
  }

  if (typeof decantsImageFile !== "string" && decantsImageFile && decantsImageFile.size > 0) {
    decantsImageUrl = await saveUploadedImage(decantsImageFile);
  }

  await prisma.storeSettings.upsert({
    where: { id: "main" },
    update: {
      ...parsed,
      heroImageUrl,
      decantsImageUrl,
      heroSlides: {
        deleteMany: {},
      },
    },
    create: {
      id: "main",
      ...parsed,
      heroImageUrl,
      decantsImageUrl,
      contactTitle: currentSettings?.contactTitle ?? "Sobre Nós",
      contactIntro:
        currentSettings?.contactIntro ??
        "Somos a Ana e o Carlos, da Ilha Terceira. Criámos a Perfumaria 9 Ilhas para trazer perfumes árabes originais aos Açores, com atendimento próximo, produtos originais e entrega rápida.",
      location: currentSettings?.location ?? "Ilha Terceira, Açores",
      phone: currentSettings?.phone ?? "+351 965420948",
      whatsappNumber: currentSettings?.whatsappNumber ?? "351965420948",
      whatsappLabel: currentSettings?.whatsappLabel ?? "Apoio por WhatsApp",
      openingHours:
        currentSettings?.openingHours ?? "Todos os dias, das 08h00 às 22h00",
      contactEmail: currentSettings?.contactEmail ?? "perfumaria9ilhas@hotmail.com",
    },
  });

  revalidatePath("/");
  revalidatePath("/catalogo");
  revalidatePath("/contactos");
  revalidatePath("/sobre-nos");
  revalidatePath("/condicoes");
  revalidatePath("/admin");
  revalidatePath("/admin/loja");
  redirect("/admin/loja?saved=1");
}

export async function saveAboutSettings(formData: FormData) {
  await requireAdmin();

  const parsed = aboutSettingsSchema.parse({
    contactTitle: formData.get("contactTitle"),
    contactIntro: formData.get("contactIntro"),
    location: formData.get("location"),
    phone: formData.get("phone"),
    whatsappNumber: formData.get("whatsappNumber"),
    whatsappLabel: formData.get("whatsappLabel"),
    openingHours: formData.get("openingHours"),
    contactEmail: formData.get("contactEmail")?.toString().trim() || undefined,
  });

  await prisma.storeSettings.upsert({
    where: { id: "main" },
    update: parsed,
    create: {
      id: "main",
      storeName: "9 Ilhas Perfumaria",
      heroTitle: "Perfumes árabes com presença, entrega próxima.",
      heroDescription:
        "Perfumes árabes, cosméticos e ambientadores com atendimento a partir da Ilha Terceira.",
      heroPrimaryButtonLabel: "Ver Catálogo",
      heroSecondaryButtonLabel: "Sobre Nós",
      heroBenefitOne: "Perfumes 100% Originais",
      heroBenefitTwo: "Entrega rápida na Ilha Terceira",
      heroBenefitThree: "Atendimento personalizado por WhatsApp",
      heroBenefitFour: "Amostras disponíveis em 5ml",
      homeFeaturedEyebrow: "Mais vendidos",
      homeFeaturedTitle: "Os Preferidos dos Nossos Clientes",
      homeFeaturedDescription:
        "As fragrâncias mais procuradas e recomendadas pelos nossos clientes.",
      homeFeaturedButtonLabel: "Ver todos",
      homeDecantsEyebrow: "Serviço complementar",
      homeDecantsTitle: "Experimente antes de comprar",
      homeDecantsDescription:
        "Decants de 5ml e 10ml disponíveis em perfumes selecionados.",
      homeDecantsButtonLabel: "Ver Decants",
      homeWhyChooseEyebrow: "Confiança",
      homeWhyChooseTitle: "Porque Comprar na Perfumaria 9 Ilhas?",
      whyChooseItemOneTitle: "Entrega rápida na Ilha Terceira",
      whyChooseItemOneText: "Receba com rapidez e acompanhamento próximo.",
      whyChooseItemTwoTitle: "Envio para Açores, Madeira e Portugal Continental",
      whyChooseItemTwoText: "Preparamos cada encomenda com atenção e segurança.",
      whyChooseItemThreeTitle: "Perfumes 100% Originais",
      whyChooseItemThreeText: "Selecionamos referências autênticas e confiáveis.",
      whyChooseItemFourTitle: "Atendimento via WhatsApp",
      whyChooseItemFourText: "Respondemos de forma próxima e personalizada.",
      whyChooseItemFiveTitle: "Pagamento Seguro",
      whyChooseItemFiveText: "Confirmação clara antes de finalizar a encomenda.",
      homeTestimonialsEyebrow: "Testemunhos",
      homeTestimonialsTitle: "O que dizem os nossos clientes",
      catalogTitle: "Catálogo de perfumes árabes",
      catalogIntro:
        "Escolha por marca, pesquise rapidamente e adicione ao carrinho para finalizar no WhatsApp.",
      footerDescription:
        "Seleção cuidada de perfumes árabes, cosméticos e ambientadores com envio para Terceira, Açores e Portugal Continental.",
      ...parsed,
    },
  });

  revalidatePath("/sobre-nos");
  revalidatePath("/contactos");
  revalidatePath("/admin");
  revalidatePath("/admin/sobre-nos");
  redirect("/admin/sobre-nos?saved=1");
}

export async function createCustomerAccount(formData: FormData) {
  const parsed = customerAccountSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    address: formData.get("address"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    redirect("/conta?registerError=1");
  }

  const normalizedEmail = normalizeCustomerEmail(parsed.data.email);
  const passwordHash = await hash(parsed.data.password, 10);

  let customer;
  try {
    customer = await prisma.customerAccount.create({ data: {
      firstName: parsed.data.firstName, lastName: parsed.data.lastName,
      email: normalizedEmail, phone: parsed.data.phone, address: parsed.data.address, passwordHash,
    } });
  } catch { redirect("/conta?registerError=1"); }

  await clearSession();
  await createCustomerSession({
    sub: customer.id,
    email: customer.email,
    firstName: customer.firstName,
    lastName: customer.lastName,
  });

  revalidatePath("/admin");
  redirect("/conta?registered=1");
}

export async function loginCustomer(formData: FormData) {
  const parsed = customerLoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    redirect("/conta?loginError=1");
  }

  const normalizedEmail = normalizeCustomerEmail(parsed.data.email);

  const admin = await validateAdminCredentials(normalizedEmail, parsed.data.password);

  if (admin) {
    await clearCustomerSession();
    await createSession({
      sub: admin.id,
      email: admin.email,
      name: admin.name,
    });

    redirect("/admin");
  }

  const customer = await validateCustomerCredentials(normalizedEmail, parsed.data.password);

  if (!customer) {
    redirect("/conta?loginError=1");
  }

  await clearSession();
  await createCustomerSession({
    sub: customer.id,
    email: customer.email,
    firstName: customer.firstName,
    lastName: customer.lastName,
  });

  redirect("/conta?login=1");
}

export async function logoutCustomer() {
  await clearCustomerSession();
  await clearSession();
  redirect("/conta");
}

export async function updateOrderStatus(formData: FormData) {
  await requireAdmin();

  const parsed = orderStatusSchema.parse({
    id: formData.get("id"),
    status: formData.get("status"),
  });

  await prisma.siteOrder.update({
    where: { id: parsed.id },
    data: {
      status: parsed.status,
    },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/pedidos");
}

export async function deleteOrder(formData: FormData) {
  await requireAdmin();

  const id = z.string().min(1).parse(formData.get("id"));

  await prisma.siteOrder.delete({
    where: { id },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/pedidos");
}

export async function getAuthenticatedCustomerSnapshot() {
  const customer = await getCurrentCustomer();

  if (!customer) {
    return null;
  }

  return prisma.customerAccount.findUnique({
    where: { id: customer.id },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      address: true,
      createdAt: true,
    },
  });
}

export async function submitStoreReview(formData: FormData) {
  const parsed = storeReviewSchema.safeParse({
    name: formData.get("name"),
    rating: formData.get("rating"),
    comment: formData.get("comment"),
  });

  if (!parsed.success) {
    redirect("/?reviewError=1#avaliacoes");
  }

  await prisma.storeReview.create({
    data: {
      name: parsed.data.name,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      approved: true,
    },
  });

  revalidatePath("/");
  redirect("/?reviewSaved=1#avaliacoes");
}

export async function deleteStoreReview(formData: FormData) {
  await requireAdmin();

  const id = z.string().min(1).parse(formData.get("id"));

  await prisma.storeReview.delete({
    where: { id },
  });

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/comentarios");
}
