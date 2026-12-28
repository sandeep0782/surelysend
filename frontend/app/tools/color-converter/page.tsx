import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("color-converter");
export default function Page() {
  return <AdvancedToolPage slug="color-converter" />;
}
