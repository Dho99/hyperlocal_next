import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BrandLogo } from "@/components/ui/brand-logo";

const MANAGER_LINKS = [
    {
        type: "DESTINATION",
        href: "/kelola/destinasi",
        label: "Destinasi",
    },
    { type: "UMKM", href: "/kelola/umkm", label: "UMKM" },
    {
        type: "ACCOMMODATION",
        href: "/kelola/penginapan",
        label: "Penginapan",
    },
] as const;

export default async function ManagerLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect("/halal");
    if (session.user.role !== "manager" && session.user.role !== "admin") {
        redirect("/unauthorized");
    }

    const currentUser = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { banned: true },
    });
    if (currentUser?.banned) {
        redirect("/unauthorized");
    }

    const links =
        session.user.role === "admin"
            ? MANAGER_LINKS
            : MANAGER_LINKS.filter(
                  (link) => link.type === session.user.managerType,
              );

    return (
        <div className="min-h-dvh bg-background">
            <header className="border-b bg-card">
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
                    <Link href="/" className="flex items-center gap-3">
                        <BrandLogo size="sm" />
                        <span className="hidden text-sm font-semibold sm:inline">
                            Dashboard Pengelola
                        </span>
                    </Link>
                    <nav className="flex items-center gap-1">
                        {links.map((link) => (
                            <Link
                                key={link.href}
                                href={link.href}
                                className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                            >
                                {link.label}
                            </Link>
                        ))}
                        <Link
                            href="/"
                            className="ml-2 rounded-md border px-3 py-2 text-sm font-medium"
                        >
                            Beranda
                        </Link>
                    </nav>
                </div>
            </header>
            <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        </div>
    );
}
