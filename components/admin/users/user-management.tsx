"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, ShieldCheck, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { getApiErrorMessage } from "@/lib/api-error";

interface ManagedCounts {
    managedDestinations: number;
    managedUmkms: number;
    managedAccommodations: number;
}

interface UserRecord {
    id: string;
    name: string;
    email: string;
    role: string;
    managerType: string | null;
    emailVerified: boolean;
    banned: boolean | null;
    createdAt: string;
    _count?: ManagedCounts;
}

const MANAGER_TYPE_LABELS: Record<string, string> = {
    DESTINATION: "Pengelola Destinasi",
    UMKM: "Pengelola UMKM",
    ACCOMMODATION: "Pengelola Penginapan",
};

const ROLE_LABELS: Record<string, string> = {
    admin: "Admin",
    manager: "Pengelola",
    user: "User",
};

function entityCount(user: UserRecord) {
    const counts = user._count;
    if (!counts) return 0;
    return (
        counts.managedDestinations +
        counts.managedUmkms +
        counts.managedAccommodations
    );
}

export function UserManagement() {
    const [users, setUsers] = useState<UserRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [form, setForm] = useState({
        name: "",
        email: "",
        password: "",
        role: "manager",
        managerType: "DESTINATION",
    });

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/admin/users");
            const json = await res.json();
            if (!res.ok) throw new Error(json.error ?? "Gagal memuat user");
            setUsers(json.data ?? []);
            setError(null);
        } catch (cause: unknown) {
            setError(getApiErrorMessage(cause));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load();
    }, [load]);

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        setSubmitting(true);
        try {
            const res = await fetch("/api/admin/users", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...form,
                    managerType:
                        form.role === "manager" ? form.managerType : null,
                }),
            });
            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.error ?? "Gagal menambah user");
            }
            toast.success("Akun pengelola berhasil dibuat");
            setForm({
                name: "",
                email: "",
                password: "",
                role: "manager",
                managerType: "DESTINATION",
            });
            await load();
        } catch (cause: unknown) {
            toast.error(getApiErrorMessage(cause));
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Plus className="size-5" />
                        Tambah User Pengelola
                    </CardTitle>
                    <CardDescription>
                        Buat akun untuk pengelola destinasi, UMKM, atau
                        penginapan. Akun langsung aktif dan dapat digunakan
                        untuk mendaftarkan entitasnya.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form
                        onSubmit={handleSubmit}
                        className="grid gap-4 md:grid-cols-2"
                    >
                        <div className="space-y-2">
                            <Label htmlFor="user-name">Nama</Label>
                            <Input
                                id="user-name"
                                value={form.name}
                                onChange={(event) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        name: event.target.value,
                                    }))
                                }
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="user-email">Email</Label>
                            <Input
                                id="user-email"
                                type="email"
                                value={form.email}
                                onChange={(event) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        email: event.target.value,
                                    }))
                                }
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="user-password">
                                Password awal
                            </Label>
                            <Input
                                id="user-password"
                                type="password"
                                minLength={8}
                                value={form.password}
                                onChange={(event) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        password: event.target.value,
                                    }))
                                }
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="user-role">Role</Label>
                            <select
                                id="user-role"
                                value={form.role}
                                onChange={(event) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        role: event.target.value,
                                    }))
                                }
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                            >
                                <option value="manager">Pengelola</option>
                                <option value="user">User</option>
                                <option value="admin">Admin</option>
                            </select>
                        </div>
                        {form.role === "manager" && (
                            <div className="space-y-2 md:col-span-2">
                                <Label htmlFor="manager-type">
                                    Jenis pengelola
                                </Label>
                                <select
                                    id="manager-type"
                                    value={form.managerType}
                                    onChange={(event) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            managerType: event.target.value,
                                        }))
                                    }
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="DESTINATION">
                                        Pengelola Destinasi
                                    </option>
                                    <option value="UMKM">
                                        Pengelola UMKM
                                    </option>
                                    <option value="ACCOMMODATION">
                                        Pengelola Penginapan
                                    </option>
                                </select>
                            </div>
                        )}
                        <div className="flex items-end md:col-span-2">
                            <Button type="submit" disabled={submitting}>
                                {submitting ? (
                                    <Loader2 className="mr-2 size-4 animate-spin" />
                                ) : (
                                    <Plus className="mr-2 size-4" />
                                )}
                                Buat Akun
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Users className="size-5" />
                        Daftar User
                    </CardTitle>
                    <CardDescription>
                        {users.length} akun terdaftar.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {error && (
                        <p className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                            {error}
                        </p>
                    )}
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Nama</TableHead>
                                    <TableHead>Email</TableHead>
                                    <TableHead>Role</TableHead>
                                    <TableHead>Entitas</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Dibuat</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={6}
                                            className="py-8 text-center"
                                        >
                                            <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                                        </TableCell>
                                    </TableRow>
                                ) : users.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={6}
                                            className="py-8 text-center text-sm text-muted-foreground"
                                        >
                                            Belum ada user.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    users.map((user) => (
                                        <TableRow key={user.id}>
                                            <TableCell className="font-medium">
                                                {user.name}
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">
                                                {user.email}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline">
                                                    {user.role === "admin" ? (
                                                        <ShieldCheck className="mr-1 size-3" />
                                                    ) : (
                                                        <UserRound className="mr-1 size-3" />
                                                    )}
                                                    {ROLE_LABELS[user.role] ??
                                                        user.role}
                                                </Badge>
                                                {user.managerType && (
                                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                                        {MANAGER_TYPE_LABELS[
                                                            user.managerType
                                                        ] ?? user.managerType}
                                                    </p>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {user.role === "manager"
                                                    ? `${entityCount(user)} entitas`
                                                    : "-"}
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={
                                                        user.banned
                                                            ? "destructive"
                                                            : "secondary"
                                                    }
                                                >
                                                    {user.banned
                                                        ? "Nonaktif"
                                                        : "Aktif"}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                {new Date(
                                                    user.createdAt,
                                                ).toLocaleDateString("id-ID")}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
