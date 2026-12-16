"use server";

import { db, getSyncedUser } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const eventInputSchema = z.object({
  title: z.string().trim().min(1, "Event name is required").max(100),
  description: z.string().trim().max(1000).optional().nullable(),
  duration: z.coerce
    .number()
    .int()
    .min(5, "Duration must be at least 5 minutes")
    .max(480, "Duration cannot exceed 480 minutes"),
  isPrivate: z.boolean().default(false),
  locationType: z
    .enum(["google_meet", "in_person", "phone", "custom"])
    .default("google_meet"),
  locationValue: z.string().trim().max(300).optional().nullable(),
  slug: z.string().trim().max(80).optional().nullable(),
});

function toSlug(text) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "meeting"
  );
}

async function generateUniqueSlug(userId, rawSlug, excludeEventId = null) {
  const base = toSlug(rawSlug);
  let candidate = base;
  let counter = 1;

  while (true) {
    const existing = await db.event.findFirst({
      where: {
        userId,
        slug: candidate,
        ...(excludeEventId ? { NOT: { id: excludeEventId } } : {}),
      },
      select: { id: true },
    });
    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter++;
  }
}

export async function getEvents() {
  const user = await getSyncedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const events = await db.event.findMany({
    where: { userId: user.id },
    include: {
      _count: {
        select: {
          bookings: {
            where: { status: "scheduled" },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return {
    events,
    username: user.username,
  };
}

export async function createEvent(data) {
  const user = await getSyncedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const parsed = eventInputSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid event data");
  }

  const input = parsed.data;
  const uniqueSlug = await generateUniqueSlug(user.id, input.slug || input.title);

  const newEvent = await db.event.create({
    data: {
      userId: user.id,
      title: input.title,
      slug: uniqueSlug,
      description: input.description || null,
      duration: input.duration,
      isPrivate: input.isPrivate,
      locationType: input.locationType,
      locationValue: input.locationValue || null,
    },
  });

  revalidatePath("/events");
  revalidatePath("/dashboard");
  if (user.username) revalidatePath(`/${user.username}`);
  return newEvent;
}

export async function updateEvent(eventId, data) {
  const user = await getSyncedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const existing = await db.event.findUnique({
    where: { id: eventId },
  });

  if (!existing || existing.userId !== user.id) {
    throw new Error("Event not found or unauthorized");
  }

  const parsed = eventInputSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid event data");
  }

  const input = parsed.data;
  const uniqueSlug = await generateUniqueSlug(
    user.id,
    input.slug || input.title,
    eventId
  );

  const updated = await db.event.update({
    where: { id: eventId },
    data: {
      title: input.title,
      slug: uniqueSlug,
      description: input.description || null,
      duration: input.duration,
      isPrivate: input.isPrivate,
      locationType: input.locationType,
      locationValue: input.locationValue || null,
    },
  });

  revalidatePath("/events");
  revalidatePath("/dashboard");
  revalidatePath(`/book/${eventId}`);
  if (user.username) revalidatePath(`/${user.username}`);
  return updated;
}

export async function deleteEvent(eventId) {
  const user = await getSyncedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const event = await db.event.findUnique({
    where: { id: eventId },
  });

  if (!event || event.userId !== user.id) {
    throw new Error("Event not found or unauthorized");
  }

  await db.event.delete({
    where: { id: eventId },
  });

  revalidatePath("/events");
  revalidatePath("/dashboard");
  if (user.username) revalidatePath(`/${user.username}`);
  return { success: true };
}

export async function getPublicProfileByUsername(username) {
  if (!username) return null;

  const user = await db.user.findUnique({
    where: { username: username.toLowerCase() },
    select: {
      id: true,
      name: true,
      username: true,
      imageUrl: true,
      timezone: true,
      events: {
        where: { isPrivate: false },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          duration: true,
          locationType: true,
        },
      },
    },
  });

  return user;
}
