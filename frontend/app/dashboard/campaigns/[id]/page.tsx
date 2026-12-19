import { Suspense } from "react";
import PageClient from "./page-client";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<div className="p-6">Loading campaign...</div>}>
      <PageClient />
    </Suspense>
  );
}
