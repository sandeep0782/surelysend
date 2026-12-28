import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("robots-txt-generator");
export default function Page() {
  return <AdvancedToolPage slug="robots-txt-generator" />;
}
