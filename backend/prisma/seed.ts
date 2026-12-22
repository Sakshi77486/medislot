import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

if (process.env.NODE_ENV === "production") {
  throw new Error("Development seed data is disabled in production.");
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to seed development data.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function main() {
  await prisma.subscriptionPlan.upsert({
    where: { code: "DEV_STARTER" },
    update: {},
    create: {
      name: "Development Starter",
      code: "DEV_STARTER",
      description: "Development and testing plan only.",
      price: "0",
      billingInterval: "MONTHLY",
      maxDoctors: 5,
      maxStaff: 10,
      isActive: true,
    },
  });

  const clinic = await prisma.clinic.upsert({
    where: { slug: "dev-medislot-clinic" },
    update: {},
    create: {
      name: "Development MediSlot Clinic",
      slug: "dev-medislot-clinic",
      email: "dev-clinic@example.invalid",
      phone: "+910000000000",
      address: "Development setup",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      timezone: "Asia/Kolkata",
      status: "PENDING",
    },
  });

  await prisma.clinicWorkingHours.createMany({
    data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
      clinicId: clinic.id,
      dayOfWeek,
      openTime: new Date("1970-01-01T09:00:00.000Z"),
      closeTime: new Date("1970-01-01T18:00:00.000Z"),
      isOpen: dayOfWeek >= 1 && dayOfWeek <= 6,
    })),
    skipDuplicates: true,
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error("Development seed failed.");
    await prisma.$disconnect();
    process.exitCode = 1;
  });
