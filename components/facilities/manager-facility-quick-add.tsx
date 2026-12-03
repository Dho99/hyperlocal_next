"use client";

import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/components/ui/combobox";
import { createFacility } from "@/lib/api/facility";
import { getApiErrorMessage } from "@/lib/api-error";
import {
    FACILITY_SCOPE_LABELS,
    type FacilityScope,
} from "@/lib/config/facility-scopes";
import {
    FACILITY_LABELS,
    FACILITY_TYPES,
} from "@/lib/config/halal-readiness";
import type { Facility } from "@/types/fasilitas";

export function ManagerFacilityQuickAdd({
    scope,
    onCreated,
}: {
    scope: FacilityScope;
    onCreated: (facility: Facility) => void;
}) {
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [name, setName] = useState("");
    const [facilityType, setFacilityType] = useState("");
    const [description, setDescription] = useState("");

    async function handleSave() {
        if (name.trim().length < 3) {
            toast.error("Nama fasilitas minimal 3 karakter");
            return;
        }

        setSaving(true);
        try {
            const facility = await createFacility({
                scope,
                name: name.trim(),
                description: description.trim() || null,
                facilityType: facilityType || null,
                weight: null,
                maxDistance: 5,
                photoToleranceMeters: 100,
            });
            toast.success("Fasilitas berhasil ditambahkan");
            onCreated(facility);
            setName("");
            setFacilityType("");
            setDescription("");
            setOpen(false);
        } catch (error) {
            toast.error(getApiErrorMessage(error));
        } finally {
            setSaving(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button type="button" size="sm" variant="outline">
                    <Plus className="mr-1 size-3.5" />
                    Tambah Fasilitas
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[480px]">
                <DialogHeader>
                    <DialogTitle>Tambah Fasilitas</DialogTitle>
                    <DialogDescription>
                        Fasilitas baru untuk katalog{" "}
                        {FACILITY_SCOPE_LABELS[scope]}.
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                    <div className="space-y-2">
                        <Label htmlFor="quick-facility-name">
                            Nama Fasilitas
                        </Label>
                        <Input
                            id="quick-facility-name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Contoh: Toilet Bersih"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label>Tipe Fasilitas</Label>
                        <Combobox
                            value={facilityType}
                            onValueChange={setFacilityType}
                            options={[
                                { value: "", label: "Tanpa tipe" },
                                ...FACILITY_TYPES.map((type) => ({
                                    value: type,
                                    label: FACILITY_LABELS[type],
                                })),
                            ]}
                            placeholder="Pilih tipe"
                            searchPlaceholder="Cari tipe..."
                            ariaLabel="Tipe fasilitas baru"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="quick-facility-description">
                            Deskripsi
                        </Label>
                        <Textarea
                            id="quick-facility-description"
                            value={description}
                            onChange={(event) =>
                                setDescription(event.target.value)
                            }
                            placeholder="Deskripsi singkat fasilitas"
                            rows={3}
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setOpen(false)}
                        disabled={saving}
                    >
                        Batal
                    </Button>
                    <Button
                        type="button"
                        onClick={() => void handleSave()}
                        disabled={saving}
                    >
                        {saving && (
                            <Loader2 className="mr-2 size-4 animate-spin" />
                        )}
                        Simpan Fasilitas
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
