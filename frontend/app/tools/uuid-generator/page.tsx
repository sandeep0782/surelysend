import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("uuid-generator");
export default function Page() {
  return <AdvancedToolPage slug="uuid-generator" />;
}
