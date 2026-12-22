import { app } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { expirePendingAppointments } from "./modules/appointments/appointment-expiry.js";

async function verifyDatabase() {
  await prisma.$queryRaw`SELECT 1`;
}

verifyDatabase()
  .then(() => {
    app.listen(env.PORT, () => {
      console.log(`MediSlot API listening on port ${env.PORT}`);
      setInterval(() => {
        expirePendingAppointments().catch(() => undefined);
      }, 60_000);
    });
  })
  .catch(() => {
    console.error("Database connection failed. Verify DATABASE_URL and PostgreSQL.");
    process.exit(1);
  });

const shutdown = async () => {
  await prisma.$disconnect();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);