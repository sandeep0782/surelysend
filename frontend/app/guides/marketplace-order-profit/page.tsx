import GuideArticle, { guideMetadata } from "@/components/public/GuideArticle";
import { publicGuides } from "@/lib/public-guides";
const guide = publicGuides[0];
export const metadata = guideMetadata(guide);
export default function Page(){return <GuideArticle guide={guide}/>;}
