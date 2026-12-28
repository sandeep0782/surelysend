import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("png-to-jpg-converter");
export default function Page() {
  return <AdvancedToolPage slug="png-to-jpg-converter" />;
}
