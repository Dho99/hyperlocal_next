import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";

export default async function proxy(request: NextRequest) {
    const path = request.nextUrl.pathname;

    // Define public and auth paths
    const isPublicPath = path === "/" || path === "/unauthorized";
    const isAuthPath = path.startsWith("/halal") || 
                       path.startsWith("/register");
    const isStaticPath =
        path.startsWith("/_next") ||
        path.startsWith("/api") ||
        path.includes(".") ||
        path.startsWith("/favicon.ico");

    if (isStaticPath) return NextResponse.next();

    // Get session directly from Better Auth API
    const session = await auth.api.getSession({
        headers: request.headers,
    });

    const isLoggedIn = !!session && !!session.user;

    // Redirect logic
    if (isAuthPath) {
        if (isLoggedIn) {
            if (session.user.role === "admin") {
                return NextResponse.redirect(
                    new URL("/dashboard", request.url),
                );
            }
            if (session.user.role === "manager") {
                return NextResponse.redirect(new URL("/kelola", request.url));
            }
            return NextResponse.redirect(new URL("/", request.url));
        }
        return NextResponse.next();
    }

    // Managers can open the same validation detail URLs; render the manager
    // version while keeping the shared URL.
    if (
        isLoggedIn &&
        session.user.role === "manager" &&
        path.startsWith("/validasi/") &&
        path.split("/").filter(Boolean).length >= 3
    ) {
        return NextResponse.rewrite(
            new URL(path.replace(/^\/validasi/, "/kelola/validasi"), request.url),
        );
    }

    const isAdminPath =
        path.startsWith("/dashboard") ||
        path.startsWith("/destinations") ||
        path.startsWith("/halal-facilities") ||
        path.startsWith("/umkms") ||
        path.startsWith("/accommodations") ||
        path.startsWith("/validations") ||
        path.startsWith("/validasi") ||
        path.startsWith("/statistics") ||
        path.startsWith("/settings");

    if (isAdminPath) {
        if (!isLoggedIn) {
            return NextResponse.redirect(new URL("/halal", request.url));
        }

        if (session.user.role !== "admin") {
            return NextResponse.redirect(new URL("/unauthorized", request.url));
        }
    }

    return NextResponse.next();
}

export const config = {
    matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
