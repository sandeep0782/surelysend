import Link from "next/link";
import PageClient from "../page-client";

export const instant = false;

export default function Page() {
  return (
    <>
      <div className="ss-admin-subnavigation flex flex-wrap items-center gap-4 px-6 pt-4 text-sm">
        <Link href="/admin/contacts" className="font-medium text-primary hover:underline">
          ← Back to Contacts
        </Link>
        <Link href="/admin/contacts/manage/email" className="text-muted-foreground hover:underline">
          Manage email-only contacts
        </Link>
      </div>
      <PageClient />
    </>
  );
}
