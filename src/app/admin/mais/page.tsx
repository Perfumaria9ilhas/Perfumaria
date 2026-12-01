import Link from "next/link";
import { BarChart3, House, Heart, MessageSquare, Tags, FolderOpen, Boxes, FileText, Store, Settings, History, ChevronRight, LogOut } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { logoutAdmin } from "@/actions/admin";
import { AdminShell } from "@/components/admin/admin-shell";
const links = [
  { href: "/admin/encomendas-fornecedores", label: "Encomendas a fornecedores", text: "Preparar compras e receber mercadoria", icon: Boxes },
  { href: "/admin/precos", label: "Comparar preços", text: "Fornecedores, custos e margens", icon: Tags },
  { href: "/admin/fornecedores", label: "Fornecedores", text: "Contactos e condições comerciais", icon: Store },
  { href: "/admin/clientes", label: "Clientes", text: "Histórico de compras e pendências", icon: House },
  { href: "/admin/relatorios", label: "Excel e relatórios", text: "Exportações e importações", icon: FileText },
  { href: "/admin/descontos", label: "Descontos", text: "Criar e gerir promoções", icon: Tags },
  { href: "/admin/estatisticas", label: "Estatísticas", text: "Vendas e desempenho", icon: BarChart3 },
  { href: "/admin/loja", label: "Página inicial", text: "Imagens e secções da loja", icon: House },
  { href: "/admin/marcas", label: "Marcas", text: "Gerir marcas", icon: Tags },
  { href: "/admin/categorias", label: "Categorias", text: "Gerir categorias", icon: FolderOpen },
  { href: "/admin/tipos-produto", label: "Tipos", text: "Tipos de produto", icon: Boxes },
  { href: "/admin/desejos", label: "Desejos", text: "Pedidos de disponibilidade", icon: Heart },
  { href: "/admin/comentarios", label: "Comentários", text: "Testemunhos dos clientes", icon: MessageSquare },
  { href: "/admin/sobre-nos", label: "Sobre Nós", text: "Conteúdo institucional", icon: FileText },
  { href: "/admin/stock?view=stock&history=1", label: "Histórico e movimentos", text: "Consultar o histórico por produto", icon: History },
  { href: "/admin/definicoes", label: "Definições", text: "PWA, notificações e configuração", icon: Settings },
  { href: "/", label: "Ver loja", text: "Abrir o site público", icon: Store },
];
export default async function MorePage() {
  const admin = await requireAdmin();
  const visibleLinks = admin.role === "SUPERADMIN" ? [{ href: "/admin/utilizadores", label: "Utilizadores", text: "Contas, acessos e pedidos de eliminação", icon: Settings }, ...links] : links;
  return <AdminShell title="Mais" description="Todas as ferramentas do seu Admin."><div className="admin-more-list">{visibleLinks.map(({href,label,text,icon:Icon}) => <Link key={href} href={href}><Icon size={22} /><span><strong>{label}</strong><small>{text}</small></span><ChevronRight size={18} /></Link>)}<form action={logoutAdmin}><button className="admin-more-logout"><LogOut size={22} />Terminar sessão</button></form></div></AdminShell>;
}
