import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("jpg-to-pdf");
export default function Page() {
  return <AdvancedToolPage slug="jpg-to-pdf" />;
}
