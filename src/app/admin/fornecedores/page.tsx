import {AdminShell} from "@/components/admin/admin-shell";
import {ProcurementWorkspace} from "@/components/admin/procurement-workspace";
import {requireAdmin} from "@/lib/auth";
import {getBuyingProducts} from "@/lib/procurement-data";
export default async function Page(){const actor=await requireAdmin();return <AdminShell title="Fornecedores" description="Contactos, condições comerciais e histórico."><ProcurementWorkspace owner={actor.id!} mode="suppliers" products={await getBuyingProducts()}/></AdminShell>;}
