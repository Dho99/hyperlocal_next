-- CreateEnum
CREATE TYPE "FacilityScope" AS ENUM ('DESTINATION', 'UMKM', 'ACCOMMODATION');

-- AlterTable
ALTER TABLE "halal_facilities"
ADD COLUMN "scope" "FacilityScope" NOT NULL DEFAULT 'DESTINATION';

-- CreateIndex
CREATE INDEX "halal_facilities_scope_idx" ON "halal_facilities"("scope");

-- Preserve existing accommodation facility relations by cloning the shared
-- destination facilities into the ACCOMMODATION scope.
DO $$
DECLARE
    facility RECORD;
    cloned_id TEXT;
BEGIN
    FOR facility IN
        SELECT DISTINCT hf.id, hf.name, hf.facility_type
        FROM "halal_facilities" hf
        JOIN "accommodation_halal_facilities" ahf
          ON ahf."facility_id" = hf.id
        WHERE hf."scope" = 'DESTINATION'
    LOOP
        SELECT id INTO cloned_id
        FROM "halal_facilities"
        WHERE "scope" = 'ACCOMMODATION'
          AND lower(name) = lower(facility.name)
          AND facility_type IS NOT DISTINCT FROM facility.facility_type
        LIMIT 1;

        IF cloned_id IS NULL THEN
            INSERT INTO "halal_facilities" (
                id,
                scope,
                name,
                description,
                facility_type,
                latitude,
                longitude,
                external_id,
                external_source,
                created_at,
                updated_at,
                weight,
                max_distance,
                photo_tolerance_meters
            )
            SELECT
                gen_random_uuid()::text,
                'ACCOMMODATION',
                name,
                description,
                facility_type,
                latitude,
                longitude,
                external_id,
                external_source,
                now(),
                now(),
                weight,
                max_distance,
                photo_tolerance_meters
            FROM "halal_facilities"
            WHERE id = facility.id
            RETURNING id INTO cloned_id;
        END IF;

        UPDATE "accommodation_halal_facilities"
        SET "facility_id" = cloned_id
        WHERE "facility_id" = facility.id;
    END LOOP;
END $$;
