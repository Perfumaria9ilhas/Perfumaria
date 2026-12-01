import {CollectionPage} from "@/components/store/collection-page";
import {buildPageMetadata} from "@/lib/seo";
export const metadata=buildPageMetadata({title:"Novidades",description:"Conheça as últimas referências do catálogo da Perfumaria 9 Ilhas.",path:"/novidades"});
export default function Page(){return <CollectionPage kind="novidades"/>;}
