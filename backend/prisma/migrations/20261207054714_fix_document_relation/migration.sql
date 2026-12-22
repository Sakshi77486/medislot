-- DropForeignKey
ALTER TABLE "UploadedDocument" DROP CONSTRAINT "UploadedDocument_clinicId_clinicPatientId_fkey";

-- AddForeignKey
ALTER TABLE "UploadedDocument" ADD CONSTRAINT "UploadedDocument_clinicId_clinicPatientId_fkey" FOREIGN KEY ("clinicId", "clinicPatientId") REFERENCES "ClinicPatient"("clinicId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
