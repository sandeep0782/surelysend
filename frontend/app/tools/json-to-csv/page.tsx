import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("json-to-csv");
export default function Page() {
  return <AdvancedToolPage slug="json-to-csv" />;
}
