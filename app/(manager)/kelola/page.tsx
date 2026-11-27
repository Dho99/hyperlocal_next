import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export default async function ManagerHomePage() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect("/halal");

    if (session.user.managerType === "UMKM") {
        redirect("/kelola/umkm");
    }
    if (session.user.managerType === "ACCOMMODATION") {
        redirect("/kelola/penginapan");
    }
    redirect("/kelola/destinasi");
}
