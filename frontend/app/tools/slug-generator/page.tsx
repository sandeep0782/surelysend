import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("slug-generator");
export default function Page() {
  return <AdvancedToolPage slug="slug-generator" />;
}
