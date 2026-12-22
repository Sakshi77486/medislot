import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../src/config/prisma.js";
import { hashPassword } from "../src/utils/password.js";
import { expirePendingAppointments } from "../src/modules/appointments/appointment-expiry.js";

async function createFixture() {
  const suffix = crypto.randomUUID();
  const clinic = await prisma.clinic.create({
    data: {
      name: `Test Clinic ${suffix}`,
      slug: `test-clinic-${suffix}`,
      email: `${suffix}@example.invalid`,
      status: "ACTIVE",
    },
  });
  const user = await prisma.user.create({
    data: {
      name: `Doctor ${suffix}`,
      email: `doctor-${suffix}@example.invalid`,
      passwordHash: await hashPassword("SecurePassword123!"),
      platformRole: "USER",
      doctorProfile: {
        create: {
          specialization: "General Medicine",
          status: "ACTIVE",
        },
      },
    },
    include: { doctorProfile: true },
  });
  const assignment = await prisma.clinicDoctor.create({
    data: {
      clinicId: clinic.id,
      doctorProfileId: user.doctorProfile!.id,
      consultationFee: 500,
      consultationDuration: 15,
      isActive: true,
    },
  });
  const patientUser = await prisma.user.create({
    data: {
      name: `Patient ${suffix}`,
      email: `patient-${suffix}@example.invalid`,
      passwordHash: await hashPassword("SecurePassword123!"),
      platformRole: "PATIENT",
      patientProfile: { create: {} },
    },
    include: { patientProfile: true },
  });
  const patient = await prisma.clinicPatient.create({
    data: {
      clinicId: clinic.id,
      patientProfileId: patientUser.patientProfile!.id,
      patientNumber: `TEST-${suffix.slice(0, 8)}`,
    },
  });
  return { clinic, assignment, patient, patientUser, doctorUser: user };
}

test("database prevents overlapping confirmed appointments for one doctor", async () => {
  const fixture = await createFixture();
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 15 * 60 * 1000);
  let overlapError = false;
  let successCount = 0;

  try {
    const submissions = [0, 5].map((offset) =>
      prisma.appointment.create({
        data: {
          clinicId: fixture.clinic.id,
          clinicDoctorId: fixture.assignment.id,
          clinicPatientId: fixture.patient.id,
          appointmentNumber: `APT-${crypto.randomUUID().slice(0, 8)}`,
          status: "CONFIRMED",
          startAt: new Date(start.getTime() + offset * 60 * 1000),
          endAt: new Date(end.getTime() + offset * 60 * 1000),
        },
      })
    );
    const results = await Promise.allSettled(submissions);
    successCount = results.filter((result) => result.status === "fulfilled").length;
    const rejected = results.find((result) => result.status === "rejected");
    if (rejected?.status === "rejected") {
      const error: any = rejected.reason;
      overlapError =
        error?.code === "23P01" ||
        error?.code === "P2004" ||
        String(error?.message ?? "").includes("Appointment_no_overlap_confirmed");
    }
  } finally {
    await prisma.appointment.deleteMany({ where: { clinicId: fixture.clinic.id } });
    await prisma.clinicPatient.deleteMany({ where: { clinicId: fixture.clinic.id } });
    await prisma.clinicDoctor.deleteMany({ where: { clinicId: fixture.clinic.id } });
    await prisma.patientProfile.delete({ where: { id: fixture.patientUser.patientProfile!.id } }).catch(() => {});
    await prisma.doctorProfile.delete({ where: { id: fixture.doctorUser.doctorProfile!.id } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: { in: [fixture.patientUser.id, fixture.doctorUser.id] } } });
    await prisma.clinic.delete({ where: { id: fixture.clinic.id } });
  }

  assert.equal(overlapError, true);
  assert.equal(successCount, 1);
});

test("queue numbers are unique for a clinic and date", async () => {
  const fixture = await createFixture();
  const queueDate = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  let duplicateError = false;

  try {
    await prisma.queueEntry.create({
      data: {
        clinicId: fixture.clinic.id,
        queueDate,
        queueNumber: 1,
        status: "WAITING",
      },
    });
    try {
      await prisma.queueEntry.create({
        data: {
          clinicId: fixture.clinic.id,
          queueDate,
          queueNumber: 1,
          status: "WAITING",
        },
      });
    } catch (error: any) {
      duplicateError = error?.code === "P2002";
    }
  } finally {
    await prisma.queueEntry.deleteMany({ where: { clinicId: fixture.clinic.id } });
    await prisma.clinicPatient.deleteMany({ where: { clinicId: fixture.clinic.id } });
    await prisma.clinicDoctor.deleteMany({ where: { clinicId: fixture.clinic.id } });
    await prisma.patientProfile.delete({ where: { id: fixture.patientUser.patientProfile!.id } }).catch(() => {});
    await prisma.doctorProfile.delete({ where: { id: fixture.doctorUser.doctorProfile!.id } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: { in: [fixture.patientUser.id, fixture.doctorUser.id] } } });
    await prisma.clinic.delete({ where: { id: fixture.clinic.id } });
  }

  assert.equal(duplicateError, true);
});

test("clinic membership is isolated by clinic", async () => {
  const first = await createFixture();
  const second = await createFixture();

  try {
    await prisma.clinicMember.create({
      data: {
        userId: first.doctorUser.id,
        clinicId: first.clinic.id,
        role: "DOCTOR",
        status: "ACTIVE",
      },
    });
    const secondMembership = await prisma.clinicMember.findFirst({
      where: {
        userId: first.doctorUser.id,
        clinicId: second.clinic.id,
        status: "ACTIVE",
      },
    });
    assert.equal(secondMembership, null);
  } finally {
    await prisma.clinicMember.deleteMany({
      where: { clinicId: { in: [first.clinic.id, second.clinic.id] } },
    });
    for (const fixture of [first, second]) {
      await prisma.clinicPatient.deleteMany({ where: { clinicId: fixture.clinic.id } });
      await prisma.clinicDoctor.deleteMany({ where: { clinicId: fixture.clinic.id } });
      await prisma.patientProfile.delete({ where: { id: fixture.patientUser.patientProfile!.id } }).catch(() => {});
      await prisma.doctorProfile.delete({ where: { id: fixture.doctorUser.doctorProfile!.id } }).catch(() => {});
      await prisma.user.deleteMany({ where: { id: { in: [fixture.patientUser.id, fixture.doctorUser.id] } } });
      await prisma.clinic.delete({ where: { id: fixture.clinic.id } });
    }
  }
});

test("expired pending appointments release their reservation", async () => {
  const fixture = await createFixture();
  const start = new Date(Date.now() - 60 * 60 * 1000);
  let appointmentId = "";

  try {
    const appointment = await prisma.appointment.create({
      data: {
        clinicId: fixture.clinic.id,
        clinicDoctorId: fixture.assignment.id,
        clinicPatientId: fixture.patient.id,
        appointmentNumber: `APT-${crypto.randomUUID().slice(0, 8)}`,
        status: "PENDING",
        startAt: start,
        endAt: new Date(start.getTime() + 15 * 60 * 1000),
        expiresAt: new Date(Date.now() - 60 * 1000),
      },
    });
    appointmentId = appointment.id;
    const expiredCount = await expirePendingAppointments();
    assert.ok(expiredCount >= 1);
    const expired = await prisma.appointment.findUnique({
      where: { id: appointmentId },
    });
    assert.equal(expired?.status, "EXPIRED");
  } finally {
    await prisma.appointmentEvent.deleteMany({ where: { appointmentId } }).catch(() => {});
    await prisma.appointment.deleteMany({ where: { clinicId: fixture.clinic.id } });
    await prisma.clinicPatient.deleteMany({ where: { clinicId: fixture.clinic.id } });
    await prisma.clinicDoctor.deleteMany({ where: { clinicId: fixture.clinic.id } });
    await prisma.patientProfile.delete({ where: { id: fixture.patientUser.patientProfile!.id } }).catch(() => {});
    await prisma.doctorProfile.delete({ where: { id: fixture.doctorUser.doctorProfile!.id } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: { in: [fixture.patientUser.id, fixture.doctorUser.id] } } });
    await prisma.clinic.delete({ where: { id: fixture.clinic.id } });
  }
});
