import {AdminShell} from "@/components/admin/admin-shell";
import {ProcurementWorkspace} from "@/components/admin/procurement-workspace";
import {StockAdminTable} from "@/components/admin/stock-admin-table";
import {requireAdmin} from "@/lib/auth";
import {getBuyingProducts} from "@/lib/procurement-data";
import {getAdminStockTableData} from "@/lib/stock-server";
export default async function Page({searchParams}:{searchParams:Promise<{editar?:string}>}){const actor=await requireAdmin();const p=await searchParams;const data=p.editar==='1'?await getAdminStockTableData():null;return <AdminShell title="Comparar preços" description="Fornecedores, custos e margens potenciais de futuras compras.">{data?<StockAdminTable initialView="STOCK" kitPriceInCents={data.kitPriceInCents} draftOwnerKey={actor.id!} rows={data.rows} brands={data.brands} categories={data.categories} customerNames={data.customerNames} customerSummaries={data.customerSummaries}/>:<ProcurementWorkspace owner={actor.id!} mode="prices" products={await getBuyingProducts()}/>}</AdminShell>;}