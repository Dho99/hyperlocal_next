-- CreateEnum
CREATE TYPE "ManagerType" AS ENUM ('DESTINATION', 'UMKM', 'ACCOMMODATION');

-- AlterTable
ALTER TABLE "accommodations" ADD COLUMN     "manager_id" TEXT;

-- AlterTable
ALTER TABLE "destinations" ADD COLUMN     "manager_id" TEXT;

-- AlterTable
ALTER TABLE "umkms" ADD COLUMN     "manager_id" TEXT;

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "manager_type" "ManagerType";

-- CreateIndex
CREATE INDEX "accommodations_manager_id_idx" ON "accommodations"("manager_id");

-- CreateIndex
CREATE INDEX "destinations_manager_id_idx" ON "destinations"("manager_id");

-- CreateIndex
CREATE INDEX "umkms_manager_id_idx" ON "umkms"("manager_id");

-- AddForeignKey
ALTER TABLE "destinations" ADD CONSTRAINT "destinations_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accommodations" ADD CONSTRAINT "accommodations_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "umkms" ADD CONSTRAINT "umkms_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
