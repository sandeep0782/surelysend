import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("case-converter");
export default function Page() {
  return <AdvancedToolPage slug="case-converter" />;
}
