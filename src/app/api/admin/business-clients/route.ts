import {requireAdmin} from '@/lib/auth';import {prisma} from '@/lib/prisma';
export async function GET(){await requireAdmin();const rows=await prisma.customerAccount.findMany({where:{active:true},select:{id:true,firstName:true,lastName:true},orderBy:{firstName:'asc'}});return Response.json(rows.map(r=>({id:r.id,name:`${r.firstName} ${r.lastName}`})),{headers:{'Cache-Control':'no-store'}});}
