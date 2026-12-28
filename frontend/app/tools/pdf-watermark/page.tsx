import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("pdf-watermark");
export default function Page() {
  return <AdvancedToolPage slug="pdf-watermark" />;
}
