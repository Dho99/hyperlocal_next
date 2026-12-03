import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCategories } from "@/lib/services/category-service";
import { getUmkm } from "@/lib/services/umkm-service";
import { UmkmForm } from "@/components/admin/umkms/umkm-form";
import { CategoryType } from "@/lib/generated/prisma";

export default async function EditManagerUmkmPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect("/halal");

    const owner = await prisma.umkm.findUnique({
        where: { id },
        select: { managerId: true },
    });
    if (!owner) notFound();
    if (
        session.user.role !== "admin" &&
        (session.user.managerType !== "UMKM" ||
            owner.managerId !== session.user.id)
    ) {
        redirect("/kelola");
    }

    const [umkm, categories] = await Promise.all([
        getUmkm(id),
        getCategories(CategoryType.UMKM),
    ]);
    if (!umkm) notFound();

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">
                    Edit UMKM
                </h1>
                <p className="text-sm text-muted-foreground">
                    Perbarui informasi UMKM {umkm.name}.
                </p>
            </div>
            <UmkmForm
                initialData={umkm}
                categories={categories}
                redirectTo="/kelola/umkm"
            />
        </div>
    );
}
