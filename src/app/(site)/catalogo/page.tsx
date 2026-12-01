import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogClient } from "@/components/catalog/catalog-client";
import { getCatalogData, getCatalogProductBySlug } from "@/lib/data";
import { getProductBottleSizeLabel } from "@/lib/product-sizes";
import {
  buildPageMetadata,
  buildProductBreadcrumbJsonLd,
  buildProductJsonLd,
  buildProductListJsonLd,
  safeJsonLd,
} from "@/lib/seo";
import { getStoreSettings } from "@/lib/store-settings";
import {EditorialHero} from "@/components/store/editorial";

type CatalogPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function getProductSlug(searchParams: Record<string, string | string[] | undefined>) {
  return typeof searchParams.produto === "string" ? searchParams.produto : null;
}

function getProductDescription(description: string) {
  const normalized = description.replace(/\s+/g, " ").trim();
  return normalized.length <= 155 ? normalized : `${normalized.slice(0, 152).trimEnd()}...`;
}

export async function generateMetadata({ searchParams }: CatalogPageProps): Promise<Metadata> {
  const query = await searchParams;
  const productSlug = getProductSlug(query);
  const settings = await getStoreSettings();

  if (productSlug) {
    const product = await getCatalogProductBySlug(productSlug);
    if (product) {
      const productPath = `/catalogo?produto=${encodeURIComponent(product.slug)}`;
      return buildPageMetadata({
        title: `${product.name} ${getProductBottleSizeLabel(product)} da ${product.brand.name}`,
        description: getProductDescription(product.description),
        path: productPath,
        imageUrl: product.imageUrl,
      });
    }
  }

  return buildPageMetadata({
    title: "Cat\u00e1logo de Perfumes \u00c1rabes",
    description:
      "Explore o cat\u00e1logo de perfumes \u00e1rabes originais da Perfumaria 9 Ilhas, com entrega na Ilha Terceira e envios para A\u00e7ores, Madeira e Portugal Continental.",
    path: "/catalogo",
    imageUrl: settings.heroImageUrl,
  });
}

export default async function CatalogoPage({ searchParams }: CatalogPageProps) {
  const query = await searchParams;
  const productSlug = getProductSlug(query);
  const [{ products }, settings, selectedProduct] = await Promise.all([
    getCatalogData(),
    getStoreSettings(),
    productSlug ? getCatalogProductBySlug(productSlug) : Promise.resolve(null),
  ]);

  if (query.produto !== undefined && !selectedProduct) {
    notFound();
  }

  const productPath = selectedProduct
    ? `/catalogo?produto=${encodeURIComponent(selectedProduct.slug)}`
    : null;
  const catalogJsonLd = buildProductListJsonLd(
    products.slice(0, 20),
    settings.catalogTitle,
    "/catalogo",
  );

  return (
    <div className="store-container">
      {!selectedProduct ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(catalogJsonLd) }}
        />
      ) : null}
      {selectedProduct && productPath ? (
        <>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: safeJsonLd(buildProductJsonLd(selectedProduct, productPath)) }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: safeJsonLd(buildProductBreadcrumbJsonLd(selectedProduct.name, productPath)) }}
          />
        </>
      ) : null}

      {!selectedProduct?<EditorialHero eyebrow="Catálogo" title="Catálogo de perfumes" text="Descubra a nossa seleção de perfumes árabes originais."/>:null}
      <div className="store-catalog-heading editorial-breadcrumb">
        <nav className="store-breadcrumb" aria-label="Localização"><Link href="/">Início</Link> › Catálogo</nav>
        {selectedProduct?<h1>Catálogo</h1>:null}
      </div>
      <CatalogClient products={products} whatsappNumber={settings.whatsappNumber} />
    </div>
  );
}
