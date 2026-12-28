import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("simple-interest-calculator");
export default function Page() {
  return <AdvancedToolPage slug="simple-interest-calculator" />;
}
