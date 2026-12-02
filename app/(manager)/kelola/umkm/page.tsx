import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { ManagerEntityTable } from "@/components/manager/manager-entity-table";
import { getEntityReportCounts } from "@/lib/services/manager-feedback-service";

export default async function ManagerUmkmPage() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect("/halal");
    if (
        session.user.role !== "admin" &&
        session.user.managerType !== "UMKM"
    ) {
        redirect("/kelola");
    }

    const umkms = await prisma.umkm.findMany({
        where:
            session.user.role === "admin"
                ? {}
                : { managerId: session.user.id },
        orderBy: { updatedAt: "desc" },
        select: {
            id: true,
            name: true,
            slug: true,
            address: true,
            validationStatus: true,
            createdAt: true,
            rating: true,
            reviewCount: true,
        },
    });
    const reportCounts = await getEntityReportCounts("umkm", umkms);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                        UMKM Saya
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Daftar UMKM yang Anda kelola.
                    </p>
                </div>
                <Button asChild>
                    <Link href="/kelola/umkm/new">Tambah UMKM</Link>
                </Button>
            </div>

            <ManagerEntityTable
                entity="umkm"
                entityLabel="UMKM"
                subtitleLabel="Alamat"
                emptyMessage="Belum ada UMKM. Tambahkan UMKM pertama Anda."
                rows={umkms.map((umkm) => ({
                    id: umkm.id,
                    name: umkm.name,
                    subtitle: umkm.address,
                    status: umkm.validationStatus,
                    createdAt: umkm.createdAt.toISOString(),
                    rating: umkm.rating,
                    reviewCount: umkm.reviewCount,
                    reportCount: reportCounts.get(umkm.id) ?? 0,
                    validationHref: `/kelola/validasi/umkm/${umkm.id}`,
                }))}
            />
        </div>
    );
}
