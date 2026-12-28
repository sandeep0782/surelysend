import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("pdf-page-numbers");
export default function Page() {
  return <AdvancedToolPage slug="pdf-page-numbers" />;
}
