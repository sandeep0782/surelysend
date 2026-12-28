import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("text-compare");
export default function Page() {
  return <AdvancedToolPage slug="text-compare" />;
}
