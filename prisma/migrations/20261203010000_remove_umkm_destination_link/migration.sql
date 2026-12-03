-- DropForeignKey
ALTER TABLE "umkms" DROP CONSTRAINT "umkms_destination_id_fkey";

-- DropIndex
DROP INDEX "umkms_destination_id_idx";

-- AlterTable
ALTER TABLE "umkms" DROP COLUMN "destination_id";
