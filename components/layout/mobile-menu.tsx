"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
    Bookmark,
    Compass,
    Home,
    LayoutDashboard,
    LogOut,
    Lock,
    Map,
    Menu,
    Store,
    BedDouble,
    User,
    LogIn,
} from "lucide-react";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { authClient } from "@/lib/auth-client";

const menuItems = [
    { label: "Beranda", href: "/", icon: Home },
    { label: "Destinasi", href: "/destinasi", icon: Map },
    { label: "UMKM", href: "/umkm", icon: Store },
    { label: "Penginapan", href: "/penginapan", icon: BedDouble },
    { label: "Peta", href: "/peta", icon: Compass },
] as const;

function isActive(pathname: string, href: string): boolean {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
}

const itemClass =
    "flex items-center gap-3 rounded-full px-4 py-3 text-sm font-medium transition";
const idleClass = "text-foreground hover:bg-muted";
const activeClass =
    "bg-[var(--navbar-active)]/10 font-semibold text-[var(--navbar-active)]";

export function MobileMenu() {
    const [open, setOpen] = useState(false);
    const pathname = usePathname();
    const router = useRouter();
    const { data: session } = authClient.useSession();
    const user = session?.user;

    const close = () => setOpen(false);

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <button
                    type="button"
                    aria-label="Buka menu"
                    className="inline-flex size-9 items-center justify-center rounded-full transition hover:bg-[var(--navbar-active)]/15 md:hidden"
                >
                    <Menu className="size-5" />
                </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 gap-0 p-0">
                <SheetHeader className="border-b px-5 py-4">
                    <SheetTitle>Menu</SheetTitle>
                </SheetHeader>

                <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
                    {menuItems.map(({ label, href, icon: Icon }) => (
                        <Link
                            key={href}
                            href={href}
                            onClick={close}
                            className={`${itemClass} ${
                                isActive(pathname, href)
                                    ? activeClass
                                    : idleClass
                            }`}
                        >
                            <Icon className="size-5" />
                            {label}
                        </Link>
                    ))}

                    <div className="my-2 border-t" />

                    {user ? (
                        <>
                            <div className="px-4 py-2">
                                <p className="truncate text-sm font-semibold">
                                    {user.name}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                    {user.email}
                                </p>
                            </div>
                            {user.role === "admin" && (
                                <Link
                                    href="/dashboard"
                                    onClick={close}
                                    className={`${itemClass} ${idleClass}`}
                                >
                                    <LayoutDashboard className="size-5" />
                                    Dashboard
                                </Link>
                            )}
                            <Link
                                href="/profile?tab=edit"
                                onClick={close}
                                className={`${itemClass} ${idleClass}`}
                            >
                                <User className="size-5" />
                                Profil Saya
                            </Link>
                            <Link
                                href="/profile?tab=password"
                                onClick={close}
                                className={`${itemClass} ${idleClass}`}
                            >
                                <Lock className="size-5" />
                                Ubah Password
                            </Link>
                            <Link
                                href="/profile?tab=saved"
                                onClick={close}
                                className={`${itemClass} ${idleClass}`}
                            >
                                <Bookmark className="size-5" />
                                Destinasi Tersimpan
                            </Link>
                            <button
                                type="button"
                                onClick={() => {
                                    close();
                                    authClient
                                        .signOut()
                                        .then(() => router.replace("/"));
                                }}
                                className={`${itemClass} text-destructive hover:bg-destructive/10`}
                            >
                                <LogOut className="size-5" />
                                Keluar
                            </button>
                        </>
                    ) : (
                        <Link
                            href="/halal"
                            onClick={close}
                            className={`${itemClass} ${idleClass}`}
                        >
                            <LogIn className="size-5" />
                            Masuk
                        </Link>
                    )}
                </nav>
            </SheetContent>
        </Sheet>
    );
}
