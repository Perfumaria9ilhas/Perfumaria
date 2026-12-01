import {requireAdmin} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {procurementCommand,executeProcurement} from "@/lib/procurement";
import {isAccountRequestOriginAllowed} from "@/lib/account-request-origin";
import {revalidatePath} from "next/cache";
export async function GET(){await requireAdmin();const [suppliers,quotes,orders,events]=await Promise.all([prisma.supplier.findMany({orderBy:{name:"asc"}}),prisma.supplierQuote.findMany(),prisma.purchaseOrder.findMany({include:{items:true},orderBy:{orderedAt:"desc"}}),prisma.procurementEvent.findMany({orderBy:{createdAt:"desc"},take:300})]);return Response.json({suppliers,quotes,orders,events},{headers:{"Cache-Control":"no-store"}});}
export async function POST(request:Request){const actor=await requireAdmin();if(!isAccountRequestOriginAllowed(request))return Response.json({error:"Origem inválida."},{status:403});const parsed=procurementCommand.safeParse(await request.json());if(!parsed.success)return Response.json({error:"Reveja os campos, datas, quantidades e valores introduzidos."},{status:400});try{const result=await executeProcurement(prisma,parsed.data,actor.id!,actor.name);revalidatePath("/","layout");return Response.json(result);}catch(error){return Response.json({error:error instanceof Error?error.message:"Não foi possível guardar."},{status:409});}}
