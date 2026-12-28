import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("markdown-previewer");
export default function Page() {
  return <AdvancedToolPage slug="markdown-previewer" />;
}
