import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { ClientPortalView } from "@/components/portal/client-portal-view";
import { getPortalDataByToken } from "@/lib/portal/data";

export const instant = false;

export const metadata: Metadata = {
  title: "Portal Klien",
  description:
    "Portal klien Pacta untuk meninjau Change Order, mengunduh dokumen PDF, memantau invoice, dan mengajukan permintaan perubahan.",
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
