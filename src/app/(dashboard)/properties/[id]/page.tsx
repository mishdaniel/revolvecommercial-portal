import { notFound } from "next/navigation";
import { PropertyDetail } from "@/components/properties/PropertyDetail";
import { getPropertyByCode, getDocuments } from "@/lib/data/repository";
import { getCurrentUser, isManager } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function PropertyPage({
  params,
}: {
  params: { id: string };
}) {
  const property = await getPropertyByCode(params.id);
  if (!property) notFound();

  const [documents, user] = await Promise.all([
    getDocuments(property),
    getCurrentUser(),
  ]);

  return (
    <PropertyDetail
      property={property}
      documents={documents}
      canConfirm={isManager(user?.role)}
    />
  );
}
