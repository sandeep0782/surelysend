import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("cash-flow-calculator");
export default function Page() {
  return <AdvancedToolPage slug="cash-flow-calculator" />;
}
