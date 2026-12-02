-- DropForeignKey
ALTER TABLE "accommodations" DROP CONSTRAINT "accommodations_destination_id_fkey";

-- DropIndex
DROP INDEX "accommodations_destination_id_idx";

-- AlterTable
ALTER TABLE "accommodations" DROP COLUMN "destination_id";
