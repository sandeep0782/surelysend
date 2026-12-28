import SolutionPage, { solutionMetadata } from "@/components/public/SolutionPage";
import { publicSolutions } from "@/lib/public-solutions";

const solution=publicSolutions[0];
export const metadata=solutionMetadata(solution);
export default function Page(){return <SolutionPage solution={solution}/>;}
