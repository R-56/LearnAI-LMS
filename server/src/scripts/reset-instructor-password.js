import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const email = process.env.INSTRUCTOR_EMAIL?.toLowerCase();
  const password = process.env.INSTRUCTOR_PASSWORD;

  if (!email || !password || password.length < 12 ||
      Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("Check instructor email and password in .env");
  }

  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user || user.role !== "INSTRUCTOR") {
    throw new Error("Instructor account not found");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.update({
    where: { email },
    data: { passwordHash }
  });

  console.log("Instructor password reset successfully!");
}

main()
  .catch(error => {
    console.error("Reset failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
