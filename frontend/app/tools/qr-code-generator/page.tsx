import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("qr-code-generator");
export default function Page() {
  return <AdvancedToolPage slug="qr-code-generator" />;
}
