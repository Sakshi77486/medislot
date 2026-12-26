ALTER TABLE "PatientProfile"
ADD COLUMN "procedureName" TEXT,
ADD COLUMN "preferredDoctorId" UUID;

ALTER TABLE "PatientProfile"
ADD CONSTRAINT "PatientProfile_preferredDoctorId_fkey"
FOREIGN KEY ("preferredDoctorId") REFERENCES "DoctorProfile"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
