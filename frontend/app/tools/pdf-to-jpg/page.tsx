import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("pdf-to-jpg");
export default function Page() {
  return <AdvancedToolPage slug="pdf-to-jpg" />;
}
