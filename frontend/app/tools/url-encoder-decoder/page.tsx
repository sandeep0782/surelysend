import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("url-encoder-decoder");
export default function Page() {
  return <AdvancedToolPage slug="url-encoder-decoder" />;
}
