"use client";

import { Download } from "lucide-react";
import { notFound, useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { ClusterDetailBody } from "@/components/cluster-detail";
import { IconButton, Screen, ScreenHeader } from "@/components/screen";
import { fetchCluster, type LiveCluster } from "@/lib/live";
import { useOfficer } from "@/lib/officer-session";

export default function DetailKlaster({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const officer = useOfficer();
  const [cluster, setCluster] = useState<LiveCluster | null | undefined>(undefined);

  useEffect(() => {
    if (officer === null) router.replace("/petugas/login");
  }, [officer, router]);

  useEffect(() => {
    if (!officer) return;
    let alive = true;
    fetchCluster(id)
      .then((c) => {
        if (alive) setCluster(c);
      })
      .catch(() => {
        if (alive) setCluster(null);
      });
    return () => {
      alive = false;
    };
  }, [id, officer]);

  if (cluster === null) notFound();
  if (!officer || !cluster) return <div className="grid min-h-dvh place-items-center" aria-busy="true" />;

  return (
    <Screen size="form">
      <ScreenHeader
        title="Detail Klaster"
        backHref="/petugas"
        right={
          <IconButton label="Cetak atau simpan sebagai PDF" onClick={() => window.print()}>
            <Download size={22} aria-hidden="true" />
          </IconButton>
        }
      />
      <ClusterDetailBody cluster={cluster} wide />
    </Screen>
  );
}