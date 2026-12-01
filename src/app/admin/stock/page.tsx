import { AdminShell } from "@/components/admin/admin-shell";
import { StockAdminTable } from "@/components/admin/stock-admin-table";
import { requireAdmin } from "@/lib/auth";
import { getAdminStockTableData } from "@/lib/stock-server";
import { QuantityInventory } from "@/components/admin/quantity-inventory";
import { prisma } from "@/lib/prisma";
import { getSaleAccounts } from "@/lib/sale-accounts";

export default async function AdminStockPage({ searchParams }: { searchParams: Promise<{ view?: string; payment?: string; delivery?: string; period?: string; status?: string; history?: string }> }) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const initialView = params.view === "new-sale" ? "NEW_SALE" : params.view === "sales" ? "SALES" : "STOCK";
  const title = initialView === "NEW_SALE" ? "Nova venda" : initialView === "SALES" ? "Estado das vendas" : "Stock";
  const description = initialView === "NEW_SALE" ? "Registar uma nova venda." : initialView === "SALES" ? "Ver, filtrar e atualizar o estado das vendas." : "Gere o inventário, disponibilidade e produtos.";
  if (initialView === "STOCK") {
    const [products,sales]=await Promise.all([prisma.product.findMany({include:{brand:true,category:true},orderBy:{name:"asc"}}),getSaleAccounts()]);
    const reservations=new Map<string,number>();
    for(const sale of sales) for(const item of sale.items) if(!/decant/i.test(item.notes??"")) reservations.set(item.productId,(reservations.get(item.productId)??0)+item.undelivered);
    return <AdminShell title="Gerir stock" description="Quantidades, disponibilidade e histórico de movimentos."><QuantityInventory initialStatus={params.status==="low"?"low":params.status==="out"?"out":"all"} rows={products.map(p=>({id:p.id,code:p.sku,name:p.name,imageUrl:p.imageUrl,sizeLabel:p.sizeLabel,brand:p.brand.name,category:p.category.name,available:p.stock,reserved:reservations.get(p.id)??0,minimum:p.lowStockAlert,version:p.updatedAt.toISOString(),active:p.active}))}/></AdminShell>;
  }
  const data = await getAdminStockTableData();

  return (
    <AdminShell
      title={title}
      description={description}
    >
      <StockAdminTable
        key={JSON.stringify(params)}
        initialView={initialView}
        kitPriceInCents={data.kitPriceInCents}
        draftOwnerKey={`${admin.kind}:${admin.id}`}
        initialHistory={params.history === "1"}
        initialSalesStatus={params.payment === "pending" ? "PENDING" : params.payment === "paid" ? "PAID" : "ALL"}
        initialDeliveryStatus={params.delivery === "pending" ? "PENDING" : "ALL"}
        initialSalesPeriod={params.period === "all" ? "ALL" : params.period === "today" ? "TODAY" : "MONTH"}
        initialStockStatus={params.status === "low" ? "LOW" : params.status === "out" ? "OUT" : "all"}
        rows={data.rows}
        brands={data.brands}
        categories={data.categories}
        customerNames={data.customerNames}
        customerSummaries={data.customerSummaries}
      />
    </AdminShell>
  );
}
