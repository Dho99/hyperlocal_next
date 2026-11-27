import { z } from "@/lib/zod";

export const MANAGER_TYPES = [
    "DESTINATION",
    "UMKM",
    "ACCOMMODATION",
] as const;

export const adminUserSchema = z
    .object({
        name: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
        email: z.string().trim().email("Email tidak valid"),
        password: z.string().min(8, "Password minimal 8 karakter").max(128),
        role: z.enum(["user", "manager", "admin"]),
        managerType: z.enum(MANAGER_TYPES).optional().nullable(),
    })
    .superRefine((value, ctx) => {
        if (value.role === "manager" && !value.managerType) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["managerType"],
                message: "Tipe pengelola wajib dipilih",
            });
        }
        if (value.role !== "manager" && value.managerType) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["managerType"],
                message: "Tipe pengelola hanya untuk role manager",
            });
        }
    });

export const adminUserUpdateSchema = z
    .object({
        role: z.enum(["user", "manager", "admin"]).optional(),
        managerType: z.enum(MANAGER_TYPES).optional().nullable(),
        banned: z.boolean().optional(),
    })
    .superRefine((value, ctx) => {
        if (value.role === "manager" && !value.managerType) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["managerType"],
                message: "Tipe pengelola wajib dipilih",
            });
        }
    });

export type AdminUserInput = z.infer<typeof adminUserSchema>;
