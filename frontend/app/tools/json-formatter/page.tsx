import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("json-formatter");
export default function Page() {
  return <AdvancedToolPage slug="json-formatter" />;
}
