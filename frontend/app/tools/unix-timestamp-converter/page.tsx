import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("unix-timestamp-converter");
export default function Page() {
  return <AdvancedToolPage slug="unix-timestamp-converter" />;
}
