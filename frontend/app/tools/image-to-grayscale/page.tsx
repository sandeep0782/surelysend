import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("image-to-grayscale");
export default function Page() {
  return <AdvancedToolPage slug="image-to-grayscale" />;
}
