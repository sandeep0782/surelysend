import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("character-counter");
export default function Page() {
  return <AdvancedToolPage slug="character-counter" />;
}
