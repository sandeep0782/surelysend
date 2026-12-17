export const instant = false;

import { Suspense } from "react";
import EditOrganizationClient from "./edit-organization-client";

export default function EditOrganizationPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm">Loading organization...</p>}>
      <EditOrganizationClient />
    </Suspense>
  );
}
