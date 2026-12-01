import {CollectionPage} from "@/components/store/collection-page";
import {buildPageMetadata} from "@/lib/seo";
export const metadata=buildPageMetadata({title:"Promoções",description:"Os produtos em promoção e o Perfume do Dia da Perfumaria 9 Ilhas.",path:"/promocoes"});
export default function Page(){return <CollectionPage kind="promocoes"/>;}
