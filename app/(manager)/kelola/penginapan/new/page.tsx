import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AccommodationForm } from "@/app/(admin)/accommodations/components/accommodation-form";

export default async function NewManagerAccommodationPage() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect("/halal");
    if (
        session.user.role !== "admin" &&
        session.user.managerType !== "ACCOMMODATION"
    ) {
        redirect("/kelola");
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">
                    Tambah Penginapan
                </h1>
                <p className="text-sm text-muted-foreground">
                    Penginapan baru akan berstatus menunggu validasi admin.
                </p>
            </div>
            <AccommodationForm redirectTo="/kelola/penginapan" />
        </div>
    );
}
