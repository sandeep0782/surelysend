import PageClient from "./page-client";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

export default function Page({ params }: PageProps) {
  return <PageClient params={params} />;
}
