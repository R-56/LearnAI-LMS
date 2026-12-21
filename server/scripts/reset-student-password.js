import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";

async function main() {
  const email = "student1@example.com";

  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user || user.role !== "STUDENT") {
    throw new Error("Student account not found");
  }

  const temporaryPassword = crypto.randomBytes(18).toString("base64url");
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash }
  });

  console.log("Password reset successful.");
  console.log("Email:", email);
  console.log("Temporary password:", temporaryPassword);
}

main()
  .catch(error => {
    console.error("Reset failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  }); m7XtQwik_CBnbI1JpcCVNfVU