import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("image-metadata-viewer");
export default function Page() {
  return <AdvancedToolPage slug="image-metadata-viewer" />;
}
