import { Suspense } from "react";
import PageClient from "./page-client";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<div className="p-6">Loading...</div>}>
      <PageClient params={params} />
    </Suspense>
  );
}
