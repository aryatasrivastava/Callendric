"use server";

import { db, getSyncedUser } from "@/lib/db";
import {
  deleteGoogleCalendarEvent,
  getGoogleBusyIntervals,
  getGoogleCalendarStatus,
  updateGoogleCalendarEvent,
} from "@/lib/google-calendar";
import { sendCancellationEmail, sendRescheduleEmail } from "@/lib/email";
import { revalidatePath } from "next/cache";

export async function getMeetings() {
  const user = await getSyncedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const meetings = await db.booking.findMany({
    where: { userId: user.id },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          duration: true,
          locationType: true,
          locationValue: true,
        },
      },
    },
    orderBy: { dateTime: "desc" },
  });

  return {
    meetings,
    timeZone: user.timezone || "UTC",
  };
}

export async function cancelMeeting(bookingId, reason = "") {
  const user = await getSyncedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: {
      event: true,
    },
  });

  if (!booking || booking.userId !== user.id) {
    throw new Error("Booking not found or unauthorized");
  }

  if (booking.status === "cancelled") {
    return booking;
  }

  const updatedBooking = await db.booking.update({
    where: { id: bookingId },
    data: {
      status: "cancelled",
      cancelReason: reason?.trim() || null,
    },
    include: {
      event: true,
    },
  });

  if (booking.calendarEventId) {
    await deleteGoogleCalendarEvent(user.clerkUserId, booking.calendarEventId);
  }

  await sendCancellationEmail({
    booking: updatedBooking,
    event: updatedBooking.event,
    host: user,
    reason: updatedBooking.cancelReason,
  });

  revalidatePath("/meetings");
  revalidatePath("/dashboard");
  return updatedBooking;
}

export async function rescheduleMeeting(bookingId, newStartIso) {
  const user = await getSyncedUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: { event: true },
  });

  if (!booking || booking.userId !== user.id) {
    throw new Error("Booking not found or unauthorized");
  }

  if (booking.status === "cancelled") {
    throw new Error("Cancelled meetings cannot be rescheduled.");
  }

  const newStart = new Date(newStartIso);
  if (Number.isNaN(newStart.getTime()) || newStart <= new Date()) {
    throw new Error("Please select a valid future time slot.");
  }

  const durationMs = (booking.event.duration || 30) * 60000;
  const newEnd = new Date(newStart.getTime() + durationMs);
  const gapMs = (user.timeGap || 0) * 60000;

  const googleBusy = await getGoogleBusyIntervals(
    user.clerkUserId,
    newStart.toISOString(),
    newEnd.toISOString()
  );
  if (
    googleBusy.busy?.some(
      (interval) => newStart < interval.end && newEnd > interval.start
    )
  ) {
    throw new Error("Selected time conflicts with your Google Calendar.");
  }

  const updatedBooking = await db.$transaction(async (tx) => {
    const conflict = await tx.booking.findFirst({
      where: {
        userId: user.id,
        status: "scheduled",
        id: { not: bookingId },
        dateTime: { lt: new Date(newEnd.getTime() + gapMs) },
        endTime: { gt: new Date(newStart.getTime() - gapMs) },
      },
      select: { id: true },
    });

    if (conflict) {
      throw new Error("Selected time conflicts with another scheduled booking.");
    }

    return tx.booking.update({
      where: { id: bookingId },
      data: {
        dateTime: newStart,
        endTime: newEnd,
      },
      include: { event: true },
    });
  });

  if (updatedBooking.calendarEventId) {
    await updateGoogleCalendarEvent(
      user.clerkUserId,
      updatedBooking.calendarEventId,
      {
        startIso: newStart.toISOString(),
        endIso: newEnd.toISOString(),
        timeZone: user.timezone || "UTC",
      }
    );
  }

  await sendRescheduleEmail({
    booking: updatedBooking,
    event: updatedBooking.event,
    host: user,
  });

  revalidatePath("/meetings");
  revalidatePath("/dashboard");
  return updatedBooking;
}

export async function getDashboardStats() {
  const user = await getSyncedUser();
  if (!user) {
    return {
      totalEvents: 0,
      upcomingMeetingsCount: 0,
      completedMeetingsCount: 0,
      upcomingMeetings: [],
      username: null,
      timezone: "UTC",
      googleCalendarConnected: false,
    };
  }

  const now = new Date();

  const [
    totalEvents,
    upcomingMeetings,
    upcomingMeetingsCount,
    completedMeetingsCount,
    googleStatus,
  ] = await Promise.all([
    db.event.count({ where: { userId: user.id } }),
    db.booking.findMany({
      where: {
        userId: user.id,
        status: "scheduled",
        dateTime: { gte: now },
      },
      include: {
        event: {
          select: {
            title: true,
            duration: true,
            locationType: true,
          },
        },
      },
      orderBy: { dateTime: "asc" },
      take: 3,
    }),
    db.booking.count({
      where: {
        userId: user.id,
        status: "scheduled",
        dateTime: { gte: now },
      },
    }),
    db.booking.count({
      where: {
        userId: user.id,
        status: "scheduled",
        dateTime: { lt: now },
      },
    }),
    getGoogleCalendarStatus(user.clerkUserId),
  ]);

  return {
    totalEvents,
    upcomingMeetingsCount,
    completedMeetingsCount,
    upcomingMeetings,
    username: user.username,
    timezone: user.timezone || "UTC",
    googleCalendarConnected: googleStatus.connected,
  };
}
