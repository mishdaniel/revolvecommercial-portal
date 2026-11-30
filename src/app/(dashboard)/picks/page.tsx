import { Dashboard } from "@/components/properties/Dashboard";
import {
  getProperties,
  getVipMonths,
  getRegisteredMonths,
  getPublishedIds,
  currentVipMonth,
} from "@/lib/data/repository";

export const dynamic = "force-dynamic";

export default async function PicksPage({
  searchParams,
}: {
  searchParams?: { month?: string };
}) {
  const current = currentVipMonth();
  const [allProperties, publishedMonths, registered] = await Promise.all([
    getProperties(),
    getVipMonths(),
    getRegisteredMonths(),
  ]);

  // Month options: every registered sheet month + any published month + the
  // current calendar month. Default to the latest month that actually has
  // properties, so the pool isn't empty on first load.
  const dataMonths = allProperties
    .map((p) => p.source_month)
    .filter((m): m is string => Boolean(m));
  const latestDataMonth = [...dataMonths].sort().reverse()[0];
  const month = searchParams?.month ?? latestDataMonth ?? current;

  const monthOptions = Array.from(
    new Set([current, ...registered.map((r) => r.month), ...publishedMonths]),
  )
    .sort()
    .reverse();

  // Filter the pool to the chosen month (the admin curates one month at a time).
  const properties = allProperties.filter((p) => (p.source_month ?? null) === month);
  const publishedIds = await getPublishedIds(month);

  return (
    <Dashboard
      properties={properties}
      month={month}
      months={monthOptions}
      publishedIds={publishedIds}
    />
  );
}
