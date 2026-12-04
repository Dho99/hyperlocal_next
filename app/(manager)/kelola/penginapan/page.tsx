import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { ManagerEntityTable } from "@/components/manager/manager-entity-table";
import { getEntityReportCounts } from "@/lib/services/manager-feedback-service";

export default async function ManagerAccommodationPage() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect("/halal");
    if (
        session.user.role !== "admin" &&
        session.user.managerType !== "ACCOMMODATION"
    ) {
        redirect("/kelola");
    }

    const accommodations = await prisma.accommodation.findMany({
        where:
            session.user.role === "admin"
                ? {}
                : { managerId: session.user.id },
        orderBy: { updatedAt: "desc" },
        select: {
            id: true,
            name: true,
            slug: true,
            city: true,
            validationStatus: true,
            createdAt: true,
            rating: true,
            reviewCount: true,
        },
    });
    const reportCounts = await getEntityReportCounts(
        "accommodation",
        accommodations,
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                        Penginapan Saya
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Daftar penginapan yang Anda kelola.
                    </p>
                </div>
                <Button asChild>
                    <Link href="/kelola/penginapan/new">
                        Tambah Penginapan
                    </Link>
                </Button>
            </div>

            <ManagerEntityTable
                entity="accommodation"
                entityLabel="penginapan"
                subtitleLabel="Kota"
                emptyMessage="Belum ada penginapan. Tambahkan penginapan pertama Anda."
                rows={accommodations.map((accommodation) => ({
                    id: accommodation.id,
                    name: accommodation.name,
                    subtitle: accommodation.city,
                    status: accommodation.validationStatus,
                    createdAt: accommodation.createdAt.toISOString(),
                    rating: accommodation.rating,
                    reviewCount: accommodation.reviewCount,
                    reportCount: reportCounts.get(accommodation.id) ?? 0,
                    validationHref: `/kelola/validasi/penginapan/${accommodation.id}`,
                }))}
            />
        </div>
    );
}
