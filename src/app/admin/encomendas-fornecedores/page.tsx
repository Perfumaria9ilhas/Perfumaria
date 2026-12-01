import {AdminShell} from "@/components/admin/admin-shell";
import {ProcurementWorkspace} from "@/components/admin/procurement-workspace";
import {requireAdmin} from "@/lib/auth";
import {getBuyingProducts} from "@/lib/procurement-data";
export default async function Page({searchParams}:{searchParams:Promise<{tab?:string}>}){const params=await searchParams;const actor=await requireAdmin();return <AdminShell title="Encomendas a fornecedores" description="Reposição, preparação de compras e receção de mercadoria."><ProcurementWorkspace owner={actor.id!} mode="orders" initialTab={params.tab} products={await getBuyingProducts(true)}/></AdminShell>;}
