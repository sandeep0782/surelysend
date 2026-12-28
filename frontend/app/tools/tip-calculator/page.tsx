import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("tip-calculator");
export default function Page() {
  return <AdvancedToolPage slug="tip-calculator" />;
}
