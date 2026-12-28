import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("regex-tester");
export default function Page() {
  return <AdvancedToolPage slug="regex-tester" />;
}
