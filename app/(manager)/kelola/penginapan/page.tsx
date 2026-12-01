import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";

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
            city: true,
            validationStatus: true,
            createdAt: true,
        },
    });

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

            <div className="rounded-lg border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Nama</TableHead>
                            <TableHead>Kota</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Didaftarkan</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {accommodations.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={4}
                                    className="py-10 text-center text-sm text-muted-foreground"
                                >
                                    Belum ada penginapan. Tambahkan penginapan
                                    pertama Anda.
                                </TableCell>
                            </TableRow>
                        ) : (
                            accommodations.map((accommodation) => (
                                <TableRow key={accommodation.id}>
                                    <TableCell className="font-medium">
                                        {accommodation.name}
                                    </TableCell>
                                    <TableCell>
                                        {accommodation.city || "-"}
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="outline">
                                            {accommodation.validationStatus}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-xs text-muted-foreground">
                                        {accommodation.createdAt.toLocaleDateString(
                                            "id-ID",
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
