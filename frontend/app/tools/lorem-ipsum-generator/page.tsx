import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("lorem-ipsum-generator");
export default function Page() {
  return <AdvancedToolPage slug="lorem-ipsum-generator" />;
}
