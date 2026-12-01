-- AlterTable
ALTER TABLE "accommodations" ADD COLUMN     "destination_id" TEXT;

-- CreateIndex
CREATE INDEX "accommodations_destination_id_idx" ON "accommodations"("destination_id");

-- AddForeignKey
ALTER TABLE "accommodations" ADD CONSTRAINT "accommodations_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
