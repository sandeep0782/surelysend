import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("password-generator");
export default function Page() {
  return <AdvancedToolPage slug="password-generator" />;
}
