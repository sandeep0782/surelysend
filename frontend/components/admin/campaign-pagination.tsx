"use client";
import { Button } from "@/components/ui/button";

export default function CampaignPagination({ page, total, size, pages, count, loading = false, onChange }: {
  page: number; total?: number; size: number; pages?: number; count?: number;
  loading?: boolean; onChange: (page: number) => void;
}) {
  const lastPage = Math.max(1, pages ?? Math.ceil((total ?? 0) / size));
  const shown = count ?? Math.max(0, Math.min(size, (total ?? 0) - (page - 1) * size));
  const first = shown ? (page - 1) * size + 1 : 0;
  const last = shown ? first + shown - 1 : 0;
  return <div className="ss-pagination">
    <p className="text-sm text-muted-foreground">Showing {first} - {last}{total !== undefined ? ` of ${total}` : ""} records</p>
    <div className="ss-pagination-controls">
      <Button variant="outline" size="sm" disabled={loading || page <= 1} onClick={() => onChange(page - 1)}>Previous</Button>
      <span>Page {page} of {lastPage}</span>
      <Button variant="outline" size="sm" disabled={loading || page >= lastPage} onClick={() => onChange(page + 1)}>Next</Button>
    </div>
  </div>;
}
