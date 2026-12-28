import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("roi-calculator");
export default function Page() {
  return <AdvancedToolPage slug="roi-calculator" />;
}
