import slugify from "slugify";

export function slugifyName(value: string): string {
    const slug = slugify(value.replace(/&/g, " "), {
        lower: true,
        strict: true,
        trim: true,
        locale: "id",
    })
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 90);

    return slug || "item";
}

export function makeUniqueSlug(base: string, taken: Set<string>): string {
    if (!taken.has(base)) {
        taken.add(base);
        return base;
    }

    let suffix = 2;
    while (taken.has(`${base}-${suffix}`)) suffix += 1;
    const unique = `${base}-${suffix}`;
    taken.add(unique);
    return unique;
}