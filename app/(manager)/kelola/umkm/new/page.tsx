import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getCategories } from "@/lib/services/category-service";
import { CategoryType } from "@/lib/generated/prisma";
import { UmkmForm } from "@/components/admin/umkms/umkm-form";

export default async function NewManagerUmkmPage() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect("/halal");
    if (
        session.user.role !== "admin" &&
        session.user.managerType !== "UMKM"
    ) {
        redirect("/kelola");
    }

    const categories = await getCategories(CategoryType.UMKM);
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">
                    Tambah UMKM
                </h1>
                <p className="text-sm text-muted-foreground">
                    UMKM baru akan berstatus menunggu validasi admin.
                </p>
            </div>
            <UmkmForm
                categories={categories}
                redirectTo="/kelola/umkm"
            />
        </div>
    );
}
