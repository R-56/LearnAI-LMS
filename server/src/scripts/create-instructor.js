import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const name = process.env.INSTRUCTOR_NAME;
  const email = process.env.INSTRUCTOR_EMAIL?.toLowerCase();
  const password = process.env.INSTRUCTOR_PASSWORD;

  if (!name || !email || !password) {
    throw new Error("Instructor environment variables are missing");
  }

  if (Buffer.byteLength(password, "utf8") > 72 || password.length < 12) {
    throw new Error("Instructor password must be at least 12 characters and at most 72 bytes");
  }

  const existingUser = await prisma.user.findUnique({
    where: { email }
  });

  if (existingUser) {
    if (existingUser.role !== "INSTRUCTOR") {
      throw new Error("This email already belongs to a non-instructor account");
    }

    console.log("Instructor account already exists.");
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash: hashedPassword,
      role: "INSTRUCTOR"
    }
  });

  console.log("Instructor account created successfully!");
  console.log("Email:", email);
}

main()
  .catch((error) => {
    console.error("Instructor seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

