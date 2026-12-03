import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAccommodation } from "@/lib/services/accommodation-service";
import { AccommodationForm } from "@/app/(admin)/accommodations/components/accommodation-form";

export default async function EditManagerAccommodationPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect("/halal");

    const owner = await prisma.accommodation.findUnique({
        where: { id },
        select: { managerId: true },
    });
    if (!owner) notFound();
    if (
        session.user.role !== "admin" &&
        (session.user.managerType !== "ACCOMMODATION" ||
            owner.managerId !== session.user.id)
    ) {
        redirect("/kelola");
    }

    const accommodation = await getAccommodation(id);
    if (!accommodation) notFound();

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">
                    Edit Penginapan
                </h1>
                <p className="text-sm text-muted-foreground">
                    Perbarui informasi penginapan {accommodation.name}.
                </p>
            </div>
            <AccommodationForm
                initialData={accommodation}
                redirectTo="/kelola/penginapan"
            />
        </div>
    );
}
