import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("email-signature-generator");
export default function Page() {
  return <AdvancedToolPage slug="email-signature-generator" />;
}
