import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("html-to-pdf");
export default function Page() {
  return <AdvancedToolPage slug="html-to-pdf" />;
}
