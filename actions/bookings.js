"use server";

import { db } from "@/lib/db";
import {
  formatDateKeyInTimeZone,
  formatDateTimeDisplay,
  formatTime24InTimeZone,
  getWeekdayForDateString,
  isValidTimeZone,
  zonedDateTimeToUtc,
} from "@/lib/timezone";
import {
  createGoogleCalendarEvent,
  getGoogleBusyIntervals,
} from "@/lib/google-calendar";
import { sendBookingConfirmationEmail } from "@/lib/email";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const createBookingSchema = z.object({
  eventId: z.string().min(1),
  inviteeName: z.string().trim().min(1, "Name is required").max(120),
  inviteeEmail: z.string().trim().email("Valid email is required"),
  inviteeTimezone: z.string().default("UTC"),
  startIso: z.string().datetime({ message: "Invalid time slot" }),
  notes: z.string().trim().max(1000).optional().nullable(),
});

function addDaysToDateKey(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export async function getEventDetails(eventId) {
  const event = await db.event.findUnique({
    where: { id: eventId },
    include: {
      user: {
        select: {
          id: true,
          clerkUserId: true,
          name: true,
          email: true,
          imageUrl: true,
          username: true,
          timezone: true,
          timeGap: true,
          minNoticeMinutes: true,
          maxBookingDays: true,
          availabilities: true,
          dateOverrides: true,
        },
      },
    },
  });

  if (!event) return null;

  // Do not expose clerkUserId to the client
  const { clerkUserId: _ignored, ...safeUser } = event.user;
  return {
    ...event,
    user: safeUser,
  };
}

export async function getEventByUsernameAndSlug(username, slug) {
  if (!username || !slug) return null;

  const user = await db.user.findUnique({
    where: { username: username.toLowerCase() },
    select: { id: true },
  });
  if (!user) return null;

  const event = await db.event.findFirst({
    where: {
      userId: user.id,
      slug,
    },
    select: { id: true },
  });

  if (!event) return null;
  return getEventDetails(event.id);
}

/**
 * Compute all valid, non-overlapping time slots for a given event on an
 * invitee's calendar date ("YYYY-MM-DD") in their timezone.
 */
export async function getAvailableSlots(
  eventId,
  inviteeDateStr,
  inviteeTimeZone = "UTC"
) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inviteeDateStr)) {
    return { slots: [], calendarSynced: false };
  }

  const event = await db.event.findUnique({
    where: { id: eventId },
    include: {
      user: {
        select: {
          id: true,
          clerkUserId: true,
          timezone: true,
          timeGap: true,
          minNoticeMinutes: true,
          maxBookingDays: true,
          availabilities: true,
          dateOverrides: true,
        },
      },
    },
  });

  if (!event) {
    throw new Error("Event not found");
  }

  const host = event.user;
  const hostTz = isValidTimeZone(host.timezone) ? host.timezone : "UTC";
  const guestTz = isValidTimeZone(inviteeTimeZone) ? inviteeTimeZone : hostTz;

  // UTC bounds for the invitee's chosen calendar day
  const dayStartUtc = zonedDateTimeToUtc(inviteeDateStr, "00:00", guestTz);
  const nextDateStr = addDaysToDateKey(inviteeDateStr, 1);
  const dayEndUtc = zonedDateTimeToUtc(nextDateStr, "00:00", guestTz);

  // Determine the 1 or 2 host calendar dates overlapping the invitee's day
  const hostDateStart = formatDateKeyInTimeZone(dayStartUtc, hostTz);
  const hostDateEnd = formatDateKeyInTimeZone(
    new Date(dayEndUtc.getTime() - 1000),
    hostTz
  );
  const hostDates =
    hostDateStart === hostDateEnd
      ? [hostDateStart]
      : [hostDateStart, hostDateEnd];

  const durationMs = (event.duration || 30) * 60000;
  const gapMs = (host.timeGap || 0) * 60000;
  const now = new Date();
  const minAllowedStart = new Date(
    now.getTime() + (host.minNoticeMinutes || 0) * 60000
  );
  const maxAllowedStart = new Date(
    now.getTime() + (host.maxBookingDays || 60) * 86400000
  );

  // Generate candidate slots from host availability / date overrides
  const candidateSlots = [];
  for (const hostDate of hostDates) {
    const override = host.dateOverrides?.find((o) => o.date === hostDate);
    let isAvailable = false;
    let startStr = "09:00";
    let endStr = "17:00";

    if (override) {
      isAvailable = override.available;
      startStr = override.startTime || "09:00";
      endStr = override.endTime || "17:00";
    } else {
      const weekday = getWeekdayForDateString(hostDate);
      const avail = host.availabilities?.find((a) => a.day === weekday);
      if (avail) {
        isAvailable = avail.available;
        startStr = avail.startTime;
        endStr = avail.endTime;
      }
    }

    if (!isAvailable || startStr >= endStr) continue;

    const windowStart = zonedDateTimeToUtc(hostDate, startStr, hostTz);
    const windowEnd = zonedDateTimeToUtc(hostDate, endStr, hostTz);

    let cursor = windowStart.getTime();
    const limit = windowEnd.getTime();
    while (cursor + durationMs <= limit) {
      const slotStart = new Date(cursor);
      const slotEnd = new Date(cursor + durationMs);

      if (slotStart >= dayStartUtc && slotStart < dayEndUtc) {
        candidateSlots.push({ slotStart, slotEnd });
      }
      cursor += durationMs;
    }
  }

  if (candidateSlots.length === 0) {
    return { slots: [], calendarSynced: false };
  }

  const queryMin = new Date(dayStartUtc.getTime() - gapMs - 86400000);
  const queryMax = new Date(dayEndUtc.getTime() + gapMs + 86400000);

  const [existingBookings, googleBusy] = await Promise.all([
    db.booking.findMany({
      where: {
        userId: host.id,
        status: "scheduled",
        dateTime: { lt: queryMax },
        endTime: { gt: queryMin },
      },
      select: {
        dateTime: true,
        endTime: true,
      },
    }),
    getGoogleBusyIntervals(
      host.clerkUserId,
      dayStartUtc.toISOString(),
      dayEndUtc.toISOString()
    ),
  ]);

  const busyIntervals = [
    ...existingBookings.map((b) => ({
      start: new Date(b.dateTime.getTime() - gapMs),
      end: new Date(b.endTime.getTime() + gapMs),
    })),
    ...(googleBusy.busy || []),
  ];

  const availableSlots = candidateSlots
    .filter(({ slotStart, slotEnd }) => {
      if (slotStart < minAllowedStart) return false;
      if (slotStart > maxAllowedStart) return false;

      const hasConflict = busyIntervals.some(
        (busy) => slotStart < busy.end && slotEnd > busy.start
      );
      return !hasConflict;
    })
    .map(({ slotStart, slotEnd }) => ({
      startIso: slotStart.toISOString(),
      endIso: slotEnd.toISOString(),
      time24: formatTime24InTimeZone(slotStart, guestTz),
      label: formatDateTimeDisplay(slotStart, guestTz, {
        hour: "numeric",
        minute: "2-digit",
      }),
    }));

  return {
    slots: availableSlots,
    calendarSynced: googleBusy.connected,
  };
}

/**
 * Verify a specific UTC interval does not conflict with host availability or bookings.
 */
async function assertHostWindowAllowsSlot(host, slotStart, slotEnd) {
  const hostTz = isValidTimeZone(host.timezone) ? host.timezone : "UTC";
  const hostDate = formatDateKeyInTimeZone(slotStart, hostTz);
  const override = host.dateOverrides?.find((o) => o.date === hostDate);

  let isAvailable = false;
  let startStr = "09:00";
  let endStr = "17:00";

  if (override) {
    isAvailable = override.available;
    startStr = override.startTime || "09:00";
    endStr = override.endTime || "17:00";
  } else {
    const weekday = getWeekdayForDateString(hostDate);
    const avail = host.availabilities?.find((a) => a.day === weekday);
    if (avail) {
      isAvailable = avail.available;
      startStr = avail.startTime;
      endStr = avail.endTime;
    }
  }

  if (!isAvailable || startStr >= endStr) {
    throw new Error("Host is not available on this date.");
  }

  const windowStart = zonedDateTimeToUtc(hostDate, startStr, hostTz);
  const windowEnd = zonedDateTimeToUtc(hostDate, endStr, hostTz);
  if (slotStart < windowStart || slotEnd > windowEnd) {
    throw new Error("Selected time is outside the host's available hours.");
  }

  const now = new Date();
  const minAllowedStart = new Date(
    now.getTime() + (host.minNoticeMinutes || 0) * 60000
  );
  const maxAllowedStart = new Date(
    now.getTime() + (host.maxBookingDays || 60) * 86400000
  );

  if (slotStart < minAllowedStart) {
    throw new Error("This time slot is too soon to book.");
  }
  if (slotStart > maxAllowedStart) {
    throw new Error("This date is too far in the future.");
  }
}

export async function createBooking(data) {
  const parsed = createBookingSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid booking input");
  }

  const { eventId, inviteeName, inviteeEmail, inviteeTimezone, startIso, notes } =
    parsed.data;

  const event = await db.event.findUnique({
    where: { id: eventId },
    include: {
      user: {
        include: {
          availabilities: true,
          dateOverrides: true,
        },
      },
    },
  });

  if (!event) {
    throw new Error("Event not found");
  }

  const host = event.user;
  const hostTz = isValidTimeZone(host.timezone) ? host.timezone : "UTC";
  const guestTz = isValidTimeZone(inviteeTimezone) ? inviteeTimezone : hostTz;

  const slotStart = new Date(startIso);
  if (Number.isNaN(slotStart.getTime())) {
    throw new Error("Invalid start time");
  }
  const slotEnd = new Date(slotStart.getTime() + event.duration * 60000);

  await assertHostWindowAllowsSlot(host, slotStart, slotEnd);

  const gapMs = (host.timeGap || 0) * 60000;
  const overlapStart = new Date(slotStart.getTime() - gapMs);
  const overlapEnd = new Date(slotEnd.getTime() + gapMs);

  // Check Google Calendar free/busy before reserving
  const googleBusy = await getGoogleBusyIntervals(
    host.clerkUserId,
    slotStart.toISOString(),
    slotEnd.toISOString()
  );
  if (
    googleBusy.busy?.some(
      (interval) => slotStart < interval.end && slotEnd > interval.start
    )
  ) {
    throw new Error("This time slot conflicts with an event on the host's calendar.");
  }

  // Create Google Calendar event (and Google Meet link if connected)
  let meetLink = null;
  let calendarEventId = null;

  const calendarResult = await createGoogleCalendarEvent({
    clerkUserId: host.clerkUserId,
    summary: `${event.title} with ${inviteeName}`,
    description: [
      event.description || "",
      notes ? `Invitee Notes: ${notes}` : "",
    ]
      .filter(Boolean)
      .join("\n\n"),
    startIso: slotStart.toISOString(),
    endIso: slotEnd.toISOString(),
    inviteeEmail,
    inviteeName,
    timeZone: hostTz,
    includeMeet: event.locationType === "google_meet",
    location:
      event.locationType !== "google_meet" ? event.locationValue || undefined : undefined,
  });

  if (calendarResult) {
    calendarEventId = calendarResult.calendarEventId;
    meetLink = calendarResult.meetLink;
  }

  // Fallback meeting link if Google Calendar OAuth isn't connected yet
  if (event.locationType === "google_meet" && !meetLink) {
    const roomSlug = `callendric-${event.id.slice(0, 8)}-${crypto.randomUUID().slice(0, 8)}`;
    meetLink = `https://meet.jit.si/${roomSlug}`;
  } else if (event.locationType !== "google_meet" && event.locationValue) {
    meetLink = event.locationValue;
  }

  // Atomic transaction to prevent double-booking
  const booking = await db.$transaction(async (tx) => {
    const conflict = await tx.booking.findFirst({
      where: {
        userId: host.id,
        status: "scheduled",
        dateTime: { lt: overlapEnd },
        endTime: { gt: overlapStart },
      },
      select: { id: true },
    });

    if (conflict) {
      throw new Error("This time slot is no longer available.");
    }

    return tx.booking.create({
      data: {
        eventId: event.id,
        userId: host.id,
        inviteeName,
        inviteeEmail,
        inviteeTimezone: guestTz,
        notes: notes || null,
        dateTime: slotStart,
        endTime: slotEnd,
        meetLink,
        calendarEventId,
        status: "scheduled",
      },
    });
  });

  // Send confirmation emails with .ics invite
  await sendBookingConfirmationEmail({ booking, event, host });

  revalidatePath("/meetings");
  revalidatePath("/dashboard");
  return booking;
}
