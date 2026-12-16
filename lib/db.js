import { PrismaClient } from "@prisma/client";
import { currentUser } from "@clerk/nextjs/server";

const globalForPrisma = globalThis;

export const db = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}

const DEFAULT_AVAILABILITIES = [
  { day: "Monday", available: true, startTime: "09:00", endTime: "17:00" },
  { day: "Tuesday", available: true, startTime: "09:00", endTime: "17:00" },
  { day: "Wednesday", available: true, startTime: "09:00", endTime: "17:00" },
  { day: "Thursday", available: true, startTime: "09:00", endTime: "17:00" },
  { day: "Friday", available: true, startTime: "09:00", endTime: "17:00" },
  { day: "Saturday", available: false, startTime: "09:00", endTime: "17:00" },
  { day: "Sunday", available: false, startTime: "09:00", endTime: "17:00" },
];

/**
 * Generate a unique slug/username candidate that does not collide in Postgres.
 */
async function generateUniqueUsername(base) {
  const sanitized = (base || "user").toLowerCase().replace(/[^a-z0-9]/g, "") || "user";
  let candidate = sanitized;
  let counter = 1;
  while (await db.user.findUnique({ where: { username: candidate } })) {
    candidate = `${sanitized}${counter}`;
    counter++;
  }
  return candidate;
}

/**
 * Fetch the current Clerk user, sync them in Postgres, and ensure
 * default weekly availability rows exist.
 */
export async function getSyncedUser() {
  const clerkUser = await currentUser();
  if (!clerkUser) {
    return null;
  }

  const primaryEmail = clerkUser.emailAddresses[0]?.emailAddress;
  if (!primaryEmail) {
    throw new Error("Clerk user must have an email address");
  }

  const fullName =
    `${clerkUser.firstName || ""} ${clerkUser.lastName || ""}`.trim() || null;

  let dbUser = await db.user.findUnique({
    where: { clerkUserId: clerkUser.id },
  });

  if (!dbUser) {
    const uniqueUsername = await generateUniqueUsername(
      clerkUser.username || primaryEmail.split("@")[0]
    );

    dbUser = await db.user.create({
      data: {
        clerkUserId: clerkUser.id,
        email: primaryEmail,
        name: fullName,
        imageUrl: clerkUser.imageUrl || null,
        username: uniqueUsername,
      },
    });

    await db.availability.createMany({
      data: DEFAULT_AVAILABILITIES.map((avail) => ({
        ...avail,
        userId: dbUser.id,
      })),
      skipDuplicates: true,
    });
  } else {
    const needsUsername = !dbUser.username;
    const usernameUpdate = needsUsername
      ? await generateUniqueUsername(clerkUser.username || primaryEmail.split("@")[0])
      : dbUser.username;

    if (
      dbUser.name !== fullName ||
      dbUser.imageUrl !== (clerkUser.imageUrl || null) ||
      dbUser.email !== primaryEmail ||
      needsUsername
    ) {
      dbUser = await db.user.update({
        where: { id: dbUser.id },
        data: {
          name: fullName,
          imageUrl: clerkUser.imageUrl || null,
          email: primaryEmail,
          username: usernameUpdate,
        },
      });
    }

    // Ensure availability rows exist even for legacy user rows
    const availCount = await db.availability.count({
      where: { userId: dbUser.id },
    });
    if (availCount === 0) {
      await db.availability.createMany({
        data: DEFAULT_AVAILABILITIES.map((avail) => ({
          ...avail,
          userId: dbUser.id,
        })),
        skipDuplicates: true,
      });
    }
  }

  return dbUser;
}
