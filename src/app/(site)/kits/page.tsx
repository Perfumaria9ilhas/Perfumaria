import {CollectionPage} from "@/components/store/collection-page";
import {buildPageMetadata} from "@/lib/seo";
export const metadata=buildPageMetadata({title:"Kits de perfumes",description:"Descubra os conjuntos e kits de oferta disponíveis na Perfumaria 9 Ilhas.",path:"/kits"});
export default function Page(){return <CollectionPage kind="kits"/>;}
