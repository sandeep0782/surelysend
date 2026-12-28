import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("unit-converter");
export default function Page() {
  return <AdvancedToolPage slug="unit-converter" />;
}
