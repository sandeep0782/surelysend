import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("pdf-metadata-viewer");
export default function Page() {
  return <AdvancedToolPage slug="pdf-metadata-viewer" />;
}
