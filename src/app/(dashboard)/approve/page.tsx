import { ApproveQueue } from "@/components/listings/ApproveQueue";
import { AddListingForm } from "@/components/listings/AddListingForm";
import {
  getIncomingListings,
  getRegisteredMonths,
  type ListingFilters,
  type ListingStatus,
} from "@/lib/data/repository";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;
const STATUSES: ListingStatus[] = ["pending", "approved", "rejected"];

const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);

export default async function ApprovePage({
  searchParams,
}: {
  searchParams: {
    status?: string;
    page?: string;
    code?: string;
    place?: string;
    sourceStatus?: string;
    dateFrom?: string;
    dateTo?: string;
    month?: string;
  };
}) {
  const status: ListingStatus = STATUSES.includes(
    searchParams.status as ListingStatus,
  )
    ? (searchParams.status as ListingStatus)
    : "pending";
  const page = Math.max(1, Number(searchParams.page) || 1);

  const filters: ListingFilters = {
    code: clean(searchParams.code),
    place: clean(searchParams.place),
    sourceStatus: clean(searchParams.sourceStatus),
    dateFrom: clean(searchParams.dateFrom),
    dateTo: clean(searchParams.dateTo),
    month: clean(searchParams.month),
  };

  const [incoming, registered] = await Promise.all([
    getIncomingListings({ status, page, pageSize: PAGE_SIZE, filters }),
    getRegisteredMonths(),
  ]);
  const months = registered.map((r) => ({ month: r.month, label: r.label ?? r.month }));

  return (
    <>
      <div className="max-w-7xl mx-auto px-6 lg:px-10 pt-8">
        <AddListingForm />
      </div>
      <ApproveQueue
        rows={incoming.rows}
        counts={incoming.counts}
        total={incoming.total}
        status={status}
        page={page}
        pageSize={PAGE_SIZE}
        filters={filters}
        months={months}
      />
    </>
  );
}
