import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("base64-encoder-decoder");
export default function Page() {
  return <AdvancedToolPage slug="base64-encoder-decoder" />;
}
