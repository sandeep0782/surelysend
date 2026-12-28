import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("pdf-rotate");
export default function Page() {
  return <AdvancedToolPage slug="pdf-rotate" />;
}
