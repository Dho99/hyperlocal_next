import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { ManagerEntityTable } from "@/components/manager/manager-entity-table";
import { getEntityReportCounts } from "@/lib/services/manager-feedback-service";

export default async function ManagerDestinationsPage() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect("/halal");
    if (
        session.user.role !== "admin" &&
        session.user.managerType !== "DESTINATION"
    ) {
        redirect("/kelola");
    }

    const destinations = await prisma.destination.findMany({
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
            status: true,
            createdAt: true,
            rating: true,
            reviewCount: true,
        },
    });
    const reportCounts = await getEntityReportCounts(
        "destination",
        destinations,
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                        Destinasi Saya
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Daftar destinasi yang Anda kelola.
                    </p>
                </div>
                <Button asChild>
                    <Link href="/kelola/destinasi/new">
                        Tambah Destinasi
                    </Link>
                </Button>
            </div>

            <ManagerEntityTable
                entity="destination"
                entityLabel="destinasi"
                subtitleLabel="Kota"
                emptyMessage="Belum ada destinasi. Tambahkan destinasi pertama Anda."
                rows={destinations.map((destination) => ({
                    id: destination.id,
                    name: destination.name,
                    subtitle: destination.city,
                    status: destination.status,
                    createdAt: destination.createdAt.toISOString(),
                    rating: destination.rating,
                    reviewCount: destination.reviewCount,
                    reportCount: reportCounts.get(destination.id) ?? 0,
                    validationHref: `/kelola/validasi/destinasi/${destination.id}`,
                }))}
            />
        </div>
    );
}
