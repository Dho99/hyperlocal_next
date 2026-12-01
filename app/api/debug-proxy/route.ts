// app/api/debug-proxy/route.ts

import { headers } from "next/headers";

export async function GET() {
    const h = await headers();

    return Response.json({
        host: h.get("host"),
        forwardedHost: h.get("x-forwarded-host"),
        forwardedFor: h.get("x-forwarded-for"),
        forwardedProto: h.get("x-forwarded-proto"),
        forwardedPort: h.get("x-forwarded-port"),
    });
}
