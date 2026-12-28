import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("random-number-generator");
export default function Page() {
  return <AdvancedToolPage slug="random-number-generator" />;
}
