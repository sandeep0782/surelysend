import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("find-and-replace");
export default function Page() {
  return <AdvancedToolPage slug="find-and-replace" />;
}
