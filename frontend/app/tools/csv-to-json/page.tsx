import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("csv-to-json");
export default function Page() {
  return <AdvancedToolPage slug="csv-to-json" />;
}
