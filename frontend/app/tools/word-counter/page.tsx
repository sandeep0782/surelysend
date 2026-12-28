import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("word-counter");
export default function Page() {
  return <AdvancedToolPage slug="word-counter" />;
}
