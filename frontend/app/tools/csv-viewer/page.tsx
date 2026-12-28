import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("csv-viewer");
export default function Page() {
  return <AdvancedToolPage slug="csv-viewer" />;
}
