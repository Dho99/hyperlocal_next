import { describe, expect, it } from "vitest";
import { withDistanceFrom, withinRadius } from "@/lib/maps/nearby";

const ORIGIN = { latitude: -7.3274, longitude: 108.2207 };

describe("nearby destination helpers", () => {
    it("annotates and sorts destinations by distance", () => {
        const result = withDistanceFrom(
            [
                { id: "far", latitude: -7.4, longitude: 108.3 },
                { id: "near", latitude: -7.3275, longitude: 108.2208 },
                { id: "missing", latitude: null, longitude: null },
            ],
            ORIGIN,
        );

        expect(result.map((item) => item.id)).toEqual(["near", "far"]);
        expect(result[0].distanceKm).toBeLessThan(result[1].distanceKm);
    });

    it("keeps only destinations inside the selected radius", () => {
        const items = [
            { id: "near", distanceKm: 1.2 },
            { id: "edge", distanceKm: 5 },
            { id: "far", distanceKm: 5.1 },
        ];

        expect(withinRadius(items, 5).map((item) => item.id)).toEqual([
            "near",
            "edge",
        ]);
    });
});
