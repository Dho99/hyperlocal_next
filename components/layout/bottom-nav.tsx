"use client";

import { Home, Map, Compass, User, Store, BedDouble } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const bottomNavItems = [
    { label: "Beranda", href: "/", icon: Home },
    { label: "Destinasi", href: "/destinasi", icon: Map },
    { label: "UMKM", href: "/umkm", icon: Store },
    { label: "Inap", href: "/penginapan", icon: BedDouble },
    { label: "Peta", href: "/peta", icon: Compass },
    { label: "Profile", href: "/profile", icon: User },
] as const;

function isActive(pathname: string, href: string): boolean {
    if (href === "/") return pathname === "/";
    if (href === "/destinasi")
        return pathname === "/destinasi" || pathname.startsWith("/destinasi/");
    if (href === "/umkm")
        return pathname === "/umkm" || pathname.startsWith("/umkm/");
    if (href === "/penginapan")
        return pathname === "/penginapan" || pathname.startsWith("/penginapan/");
    return pathname.startsWith(href);
}

export function BottomNav() {
    const pathname = usePathname();

    return (
        <nav className="fixed bottom-0 left-0 z-50 grid w-full grid-cols-6 items-center justify-items-center rounded-t-3xl bg-[var(--navbar-bg)] px-1 py-2 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur-lg md:hidden">
            {bottomNavItems.map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                return (
                    <Link
                        key={item.label}
                        href={item.href}
                        className="flex flex-col items-center justify-center"
                    >
                        <div
                            className={`flex aspect-square w-14 flex-col items-center justify-center gap-1 rounded-full transition active:scale-95 ${
                                active
                                    ? "bg-[var(--navbar-active)]/10 text-[var(--navbar-active)]"
                                    : "text-[var(--navbar-text)] hover:text-[var(--navbar-active)]"
                            }`}
                        >
                            <Icon className={`size-5 ${active ? "stroke-[2.5px]" : "stroke-2"}`} />
                            <span className="text-[9px] font-semibold tracking-tight uppercase">
                                {item.label}
                            </span>
                        </div>
                    </Link>
                );
            })}
        </nav>
    );
}
