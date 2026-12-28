import AdvancedToolPage, { toolMetadata } from "@/components/tools/advanced/AdvancedToolPage";
export const metadata = toolMetadata("whitespace-remover");
export default function Page() {
  return <AdvancedToolPage slug="whitespace-remover" />;
}
