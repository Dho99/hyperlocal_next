"use client";

import { useCallback, useMemo, useState } from "react";

export function useBulkSelection(items: Array<{ id: string }>) {
    const [selected, setSelected] = useState<Set<string>>(() => new Set());

    const itemIds = useMemo(
        () => new Set(items.map((item) => item.id)),
        [items],
    );
    const selectedIds = useMemo(
        () => [...selected].filter((id) => itemIds.has(id)),
        [selected, itemIds],
    );
    const allSelected = items.length > 0 && selectedIds.length === items.length;
    const isIndeterminate = selectedIds.length > 0 && !allSelected;

    const toggle = useCallback((id: string) => {
        setSelected((previous) => {
            const next = new Set(previous);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }, []);

    const toggleAll = useCallback(() => {
        setSelected((previous) => {
            const next = new Set(previous);
            if (items.every((item) => next.has(item.id))) {
                for (const item of items) next.delete(item.id);
            } else {
                for (const item of items) next.add(item.id);
            }
            return next;
        });
    }, [items]);

    const clear = useCallback(() => setSelected(new Set()), []);

    return {
        selectedIds,
        isSelected: (id: string) => selected.has(id),
        toggle,
        toggleAll,
        clear,
        allSelected,
        isIndeterminate,
        selectedCount: selectedIds.length,
    };
}