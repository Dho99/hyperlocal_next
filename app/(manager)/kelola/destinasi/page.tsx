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
            city: true,
            status: true,
            createdAt: true,
        },
    });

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
                        {destinations.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={4}
                                    className="py-10 text-center text-sm text-muted-foreground"
                                >
                                    Belum ada destinasi. Tambahkan destinasi
                                    pertama Anda.
                                </TableCell>
                            </TableRow>
                        ) : (
                            destinations.map((destination) => (
                                <TableRow key={destination.id}>
                                    <TableCell className="font-medium">
                                        {destination.name}
                                    </TableCell>
                                    <TableCell>
                                        {destination.city || "-"}
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="outline">
                                            {destination.status}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-xs text-muted-foreground">
                                        {destination.createdAt.toLocaleDateString(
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
