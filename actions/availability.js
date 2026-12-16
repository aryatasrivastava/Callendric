"use server";

import { db, getSyncedUser } from "@/lib/db";
import { DAYS_OF_WEEK, isValidTimeZone } from "@/lib/timezone";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const dayScheduleSchema = z.object({
  available: z.boolean(),
  start: z.string().regex(TIME_REGEX, "Invalid start time (HH:mm)"),
  end: z.string().regex(TIME_REGEX, "Invalid end time (HH:mm)"),
});

const availabilityPayloadSchema = z.object({
  schedule: z.record(z.enum(DAYS_OF_WEEK), dayScheduleSchema),
  timezone: z.string().refine(isValidTimeZone, "Invalid timezone"),
  timeGap: z.coerce.number().int().min(0).max(180),
  minNoticeMinutes: z.coerce.number().int().min(0).max(10080),
  maxBookingDays: z.coerce.number().int().min(1).max(365),
});

const dateOverrideSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
  available: z.boolean(),
  startTime: z.string().regex(TIME_REGEX).optional().nullable(),
  endTime: z.string().regex(TIME_REGEX).optional().nullable(),
});

export async function getAvailability() {
  const user = await getSyncedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const [availabilities, dateOverrides] = await Promise.all([
    db.availability.findMany({
      where: { userId: user.id },
    }),
    db.dateOverride.findMany({
      where: { userId: user.id },
      orderBy: { date: "asc" },
    }),
  ]);

  return {
    availabilities,
    dateOverrides,
    settings: {
      timezone: user.timezone || "UTC",
      timeGap: user.timeGap ?? 0,
      minNoticeMinutes: user.minNoticeMinutes ?? 60,
      maxBookingDays: user.maxBookingDays ?? 60,
    },
  };
}

export async function updateAvailability(payload) {
  const user = await getSyncedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const parsed = availabilityPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid availability settings");
  }

  const { schedule, timezone, timeGap, minNoticeMinutes, maxBookingDays } =
    parsed.data;

  // Verify start < end for every enabled day
  for (const day of DAYS_OF_WEEK) {
    const dayCfg = schedule[day];
    if (dayCfg?.available && dayCfg.start >= dayCfg.end) {
      throw new Error(`${day}: End time must be after start time.`);
    }
  }

  await db.$transaction([
    db.user.update({
      where: { id: user.id },
      data: { timezone, timeGap, minNoticeMinutes, maxBookingDays },
    }),
    ...DAYS_OF_WEEK.map((day) => {
      const dayCfg = schedule[day] || {
        available: false,
        start: "09:00",
        end: "17:00",
      };
      return db.availability.upsert({
        where: {
          userId_day: {
            userId: user.id,
            day,
          },
        },
        update: {
          available: dayCfg.available,
          startTime: dayCfg.start,
          endTime: dayCfg.end,
        },
        create: {
          userId: user.id,
          day,
          available: dayCfg.available,
          startTime: dayCfg.start,
          endTime: dayCfg.end,
        },
      });
    }),
  ]);

  revalidatePath("/availability");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function upsertDateOverride(data) {
  const user = await getSyncedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const parsed = dateOverrideSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid date override");
  }

  const { date, available, startTime, endTime } = parsed.data;
  if (available && (!startTime || !endTime || startTime >= endTime)) {
    throw new Error("Custom available hours require a valid start and end time.");
  }

  const override = await db.dateOverride.upsert({
    where: {
      userId_date: {
        userId: user.id,
        date,
      },
    },
    update: {
      available,
      startTime: available ? startTime : null,
      endTime: available ? endTime : null,
    },
    create: {
      userId: user.id,
      date,
      available,
      startTime: available ? startTime : null,
      endTime: available ? endTime : null,
    },
  });

  revalidatePath("/availability");
  return override;
}

export async function deleteDateOverride(overrideId) {
  const user = await getSyncedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const existing = await db.dateOverride.findUnique({
    where: { id: overrideId },
  });

  if (!existing || existing.userId !== user.id) {
    throw new Error("Date override not found or unauthorized");
  }

  await db.dateOverride.delete({
    where: { id: overrideId },
  });

  revalidatePath("/availability");
  return { success: true };
}
