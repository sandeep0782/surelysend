import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("json-minifier");
export default function Page() {
  return <AdvancedToolPage slug="json-minifier" />;
}
