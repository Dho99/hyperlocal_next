"use client";

import { useState } from "react";
import { Combobox } from "@/components/ui/combobox";

export function FilterSelect({
    name,
    label,
    value,
    options,
}: {
    name: string;
    label: string;
    value?: string;
    options: string[];
}) {
    const [selected, setSelected] = useState(value ?? "");

    return (
        <label className="space-y-1 text-xs font-medium">
            <span className="block text-muted-foreground">{label}</span>
            <input type="hidden" name={name} value={selected} />
            <Combobox
                value={selected}
                onValueChange={setSelected}
                options={[
                    { value: "", label: "Semua" },
                    ...options.map((option) => ({
                        value: option,
                        label: option,
                    })),
                ]}
                placeholder="Semua"
                searchPlaceholder={`Cari ${label.toLowerCase()}...`}
                ariaLabel={label}
                className="h-9 min-w-[160px]"
            />
        </label>
    );
}