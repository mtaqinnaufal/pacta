import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { ClientPortalView } from "@/components/portal/client-portal-view";
import { PAGE_METADATA } from "@/lib/copy/labels";
import { getPortalDataByToken } from "@/lib/portal/data";

export const instant = false;

export const metadata: Metadata = {
  title: PAGE_METADATA.portal.title,
  description: PAGE_METADATA.portal.description,
  robots: {
    index: false,
    follow: false,
  },
};

type PortalPageProps = {
  params: Promise<{ token: string }>;
};

export default async function PortalPage({ params }: PortalPageProps) {
  await connection();
  const { token } = await params;

  const portalData = await getPortalDataByToken(token);
  if (!portalData) {
    notFound();
  }

  return <ClientPortalView initialData={portalData} token={token} />;
}
