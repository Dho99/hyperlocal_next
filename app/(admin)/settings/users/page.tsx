import { UserManagement } from "@/components/admin/users/user-management";

export default function UsersSettingsPage() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    Pengguna & Pengelola
                </h1>
                <p className="mt-1 text-muted-foreground">
                    Buat akun pengelola destinasi, UMKM, dan penginapan.
                </p>
            </div>
            <UserManagement />
        </div>
    );
}
