import { getCategories } from "@/lib/services/category-service";
import { CategoryType } from "@/lib/generated/prisma";
import { DestinationForm } from "@/app/(admin)/destinations/components/destination-form";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export default async function NewManagerDestinationPage() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect("/halal");
    if (
        session.user.role !== "admin" &&
        session.user.managerType !== "DESTINATION"
    ) {
        redirect("/kelola");
    }

    const categories = await getCategories(CategoryType.DESTINATION);

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">
                    Tambah Destinasi
                </h1>
                <p className="text-sm text-muted-foreground">
                    Destinasi baru akan berstatus menunggu validasi admin.
                </p>
            </div>
            <DestinationForm
                categories={categories}
                redirectTo="/kelola/destinasi"
            />
        </div>
    );
}
