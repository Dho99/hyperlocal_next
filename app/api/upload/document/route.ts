import { NextRequest, NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { rateLimit, getClientKey } from "@/lib/security/rate-limit";

cloudinary.config({
    cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const MAX_PDF_SIZE = 10 * 1024 * 1024;

export async function POST(req: NextRequest) {
    const rl = rateLimit(getClientKey(req, "upload-document"), 20, 60_000);
    if (!rl.allowed) {
        return NextResponse.json(
            { success: false, message: "Too Many Requests" },
            {
                status: 429,
                headers: {
                    "Retry-After": String(
                        Math.ceil((rl.resetAt - Date.now()) / 1000),
                    ),
                },
            },
        );
    }

    try {
        const session = await auth.api.getSession({ headers: await headers() });
        if (!session || session.user.role !== "admin") {
            return NextResponse.json(
                { success: false, message: "Unauthorized" },
                { status: 401 },
            );
        }

        const formData = await req.formData();
        const file = formData.get("file");
        if (!(file instanceof File)) {
            return NextResponse.json(
                { success: false, message: "No file uploaded" },
                { status: 400 },
            );
        }

        if (file.type !== "application/pdf") {
            return NextResponse.json(
                { success: false, message: "File harus berupa PDF" },
                { status: 400 },
            );
        }

        if (file.size > MAX_PDF_SIZE) {
            return NextResponse.json(
                { success: false, message: "Ukuran PDF maksimal 10MB" },
                { status: 400 },
            );
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        if (buffer.subarray(0, 4).toString("latin1") !== "%PDF") {
            return NextResponse.json(
                { success: false, message: "File bukan PDF yang valid" },
                { status: 400 },
            );
        }
        const result = await new Promise<{
            public_id: string;
            secure_url: string;
            bytes: number;
        }>((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
                {
                    resource_type: "raw",
                    folder: "hyperlocal/validations/documents",
                    use_filename: true,
                    unique_filename: true,
                },
                (error, uploaded) => {
                    if (error) reject(error);
                    else if (uploaded) resolve(uploaded);
                    else reject(new Error("Upload returned no result"));
                },
            );
            uploadStream.end(buffer);
        });

        return NextResponse.json({
            success: true,
            message: "Dokumen berhasil diunggah",
            data: {
                filename: result.public_id,
                path: result.secure_url,
                url: result.secure_url,
                size: result.bytes,
                mimeType: "application/pdf",
            },
        });
    } catch (error: unknown) {
        console.error("Document upload error:", error);
        return NextResponse.json(
            {
                success: false,
                message:
                    error instanceof Error
                        ? error.message
                        : "Internal server error",
            },
            { status: 500 },
        );
    }
}
