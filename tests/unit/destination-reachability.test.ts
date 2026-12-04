import { describe, expect, it } from "vitest";
import { destinationSchema } from "@/lib/validations/destination.schema";

const BASE = {
    name: "Destinasi Uji",
    categoryId: "7f9a6b5c-4d3e-4f21-9a8b-7c6d5e4f3a2b",
    address: "Jalan Uji No. 1",
    city: "Bandung",
    province: "Jawa Barat",
};

describe("destination max reachability radius", () => {
    it("defaults to 5 km when omitted", () => {
        expect(destinationSchema.parse(BASE).maxReachabilityRadiusKm).toBe(5);
    });

    it("accepts a custom radius", () => {
        expect(
            destinationSchema.parse({
                ...BASE,
                maxReachabilityRadiusKm: 2.5,
            }).maxReachabilityRadiusKm,
        ).toBe(2.5);
    });

    it("allows zero to disable auto-link", () => {
        expect(
            destinationSchema.parse({
                ...BASE,
                maxReachabilityRadiusKm: 0,
            }).maxReachabilityRadiusKm,
        ).toBe(0);
    });

    it("rejects a negative radius", () => {
        expect(() =>
            destinationSchema.parse({
                ...BASE,
                maxReachabilityRadiusKm: -1,
            }),
        ).toThrow();
    });

    it("rejects a radius over 100 km", () => {
        expect(() =>
            destinationSchema.parse({
                ...BASE,
                maxReachabilityRadiusKm: 101,
            }),
        ).toThrow();
    });
});
