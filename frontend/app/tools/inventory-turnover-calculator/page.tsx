import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("inventory-turnover-calculator");
export default function Page() {
  return <AdvancedToolPage slug="inventory-turnover-calculator" />;
}
