import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCategories } from "@/lib/services/category-service";
import { getDestination } from "@/lib/services/destination-service";
import { DestinationForm } from "@/app/(admin)/destinations/components/destination-form";
import { CategoryType } from "@/lib/generated/prisma";

export default async function EditManagerDestinationPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect("/halal");

    const owner = await prisma.destination.findUnique({
        where: { id },
        select: { managerId: true },
    });
    if (!owner) notFound();
    if (
        session.user.role !== "admin" &&
        (session.user.managerType !== "DESTINATION" ||
            owner.managerId !== session.user.id)
    ) {
        redirect("/kelola");
    }

    const [destination, categories] = await Promise.all([
        getDestination(id),
        getCategories(CategoryType.DESTINATION),
    ]);
    if (!destination) notFound();

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">
                    Edit Destinasi
                </h1>
                <p className="text-sm text-muted-foreground">
                    Perbarui informasi destinasi {destination.name}.
                </p>
            </div>
            <DestinationForm
                initialData={destination}
                categories={categories}
                redirectTo="/kelola/destinasi"
            />
        </div>
    );
}
