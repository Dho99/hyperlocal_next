import "better-auth";

declare module "better-auth" {
    interface User {
        role: "admin" | "user" | "manager" | string;
        managerType?: "DESTINATION" | "UMKM" | "ACCOMMODATION" | null;
    }
}
