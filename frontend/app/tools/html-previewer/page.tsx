import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("html-previewer");
export default function Page() {
  return <AdvancedToolPage slug="html-previewer" />;
}
