import { Resend } from "resend";
import { formatDateTimeDisplay } from "@/lib/timezone";

function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  return new Resend(apiKey);
}

function getFromEmail() {
  return process.env.RESEND_FROM_EMAIL || "Callendric <onboarding@resend.dev>";
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatIcsDate(date) {
  return new Date(date)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function buildIcsAttachment({ uid, summary, description, location, start, end, method = "REQUEST" }) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Callendric//Smart Meeting Scheduler//EN",
    `METHOD:${method}`,
    "BEGIN:VEVENT",
    `UID:${uid}@callendric.app`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${formatIcsDate(start)}`,
    `DTEND:${formatIcsDate(end)}`,
    `SUMMARY:${(summary || "Meeting").replace(/\r?\n/g, " ")}`,
    `DESCRIPTION:${(description || "").replace(/\r?\n/g, "\\n")}`,
    location ? `LOCATION:${location.replace(/\r?\n/g, " ")}` : "",
    method === "CANCEL" ? "STATUS:CANCELLED" : "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);

  return {
    filename: "invite.ics",
    content: Buffer.from(lines.join("\r\n")).toString("base64"),
  };
}

function formatReadableRange(start, end, timeZone) {
  const datePart = formatDateTimeDisplay(start, timeZone, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const startPart = formatDateTimeDisplay(start, timeZone, {
    hour: "numeric",
    minute: "2-digit",
  });
  const endPart = formatDateTimeDisplay(end, timeZone, {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart}, ${startPart} - ${endPart} (${timeZone})`;
}

async function sendEmailSafe(payload) {
  const resend = getResendClient();
  if (!resend) {
    return { sent: false, reason: "RESEND_API_KEY not configured" };
  }
  try {
    const result = await resend.emails.send({
      from: getFromEmail(),
      ...payload,
    });
    if (result?.error) {
      console.error("Resend error:", result.error);
      return { sent: false, reason: result.error.message };
    }
    return { sent: true, id: result?.data?.id };
  } catch (err) {
    console.error("Email send exception:", err);
    return { sent: false, reason: err.message };
  }
}

export async function sendBookingConfirmationEmail({ booking, event, host }) {
  const inviteeTz = booking.inviteeTimezone || host.timezone || "UTC";
  const hostTz = host.timezone || "UTC";
  const locationText = booking.meetLink || event.locationValue || "Online";

  const ics = buildIcsAttachment({
    uid: booking.id,
    summary: `${event.title}: ${host.name || host.email} & ${booking.inviteeName}`,
    description: [
      event.description || "",
      booking.notes ? `Notes: ${booking.notes}` : "",
      booking.meetLink ? `Meeting Link: ${booking.meetLink}` : "",
    ]
      .filter(Boolean)
      .join("\n\n"),
    location: locationText,
    start: booking.dateTime,
    end: booking.endTime,
    method: "REQUEST",
  });

  const linkHtml = booking.meetLink
    ? `<p><strong>Meeting Link:</strong> <a href="${escapeHtml(booking.meetLink)}">${escapeHtml(booking.meetLink)}</a></p>`
    : event.locationValue
      ? `<p><strong>Location:</strong> ${escapeHtml(event.locationValue)}</p>`
      : "";

  const notesHtml = booking.notes
    ? `<p><strong>Notes:</strong> ${escapeHtml(booking.notes)}</p>`
    : "";

  const inviteeWhen = formatReadableRange(booking.dateTime, booking.endTime, inviteeTz);
  const hostWhen = formatReadableRange(booking.dateTime, booking.endTime, hostTz);

  await Promise.all([
    sendEmailSafe({
      to: booking.inviteeEmail,
      subject: `Confirmed: ${event.title} with ${host.name || host.email}`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
          <h2 style="color: #1e3a8a;">Your meeting is confirmed</h2>
          <p>Hi ${escapeHtml(booking.inviteeName)},</p>
          <p>Your <strong>${escapeHtml(event.title)}</strong> (${event.duration} mins) with <strong>${escapeHtml(host.name || host.email)}</strong> is scheduled.</p>
          <p><strong>When:</strong> ${escapeHtml(inviteeWhen)}</p>
          ${linkHtml}
          ${notesHtml}
        </div>
      `,
      attachments: [ics],
    }),
    sendEmailSafe({
      to: host.email,
      subject: `New Booking: ${event.title} with ${booking.inviteeName}`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
          <h2 style="color: #1e3a8a;">New meeting scheduled</h2>
          <p><strong>Event:</strong> ${escapeHtml(event.title)} (${event.duration} mins)</p>
          <p><strong>Invitee:</strong> ${escapeHtml(booking.inviteeName)} (${escapeHtml(booking.inviteeEmail)})</p>
          <p><strong>When:</strong> ${escapeHtml(hostWhen)}</p>
          ${linkHtml}
          ${notesHtml}
        </div>
      `,
      attachments: [ics],
    }),
  ]);
}

export async function sendCancellationEmail({ booking, event, host, reason }) {
  const inviteeTz = booking.inviteeTimezone || host.timezone || "UTC";
  const hostTz = host.timezone || "UTC";

  const ics = buildIcsAttachment({
    uid: booking.id,
    summary: `Cancelled: ${event.title}`,
    description: reason ? `Cancellation reason: ${reason}` : "Meeting cancelled",
    location: booking.meetLink || event.locationValue || "",
    start: booking.dateTime,
    end: booking.endTime,
    method: "CANCEL",
  });

  const reasonHtml = reason ? `<p><strong>Reason:</strong> ${escapeHtml(reason)}</p>` : "";

  await Promise.all([
    sendEmailSafe({
      to: booking.inviteeEmail,
      subject: `Cancelled: ${event.title} with ${host.name || host.email}`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
          <h2 style="color: #dc2626;">Meeting Cancelled</h2>
          <p>Hi ${escapeHtml(booking.inviteeName)},</p>
          <p>The meeting <strong>${escapeHtml(event.title)}</strong> scheduled for <strong>${escapeHtml(formatReadableRange(booking.dateTime, booking.endTime, inviteeTz))}</strong> has been cancelled.</p>
          ${reasonHtml}
        </div>
      `,
      attachments: [ics],
    }),
    sendEmailSafe({
      to: host.email,
      subject: `Cancelled: ${event.title} with ${booking.inviteeName}`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
          <h2 style="color: #dc2626;">Meeting Cancelled</h2>
          <p>The meeting <strong>${escapeHtml(event.title)}</strong> with ${escapeHtml(booking.inviteeName)} (${escapeHtml(formatReadableRange(booking.dateTime, booking.endTime, hostTz))}) was cancelled.</p>
          ${reasonHtml}
        </div>
      `,
      attachments: [ics],
    }),
  ]);
}

export async function sendRescheduleEmail({ booking, event, host }) {
  const inviteeTz = booking.inviteeTimezone || host.timezone || "UTC";
  const hostTz = host.timezone || "UTC";

  const ics = buildIcsAttachment({
    uid: booking.id,
    summary: `Rescheduled: ${event.title} with ${host.name || host.email}`,
    description: booking.meetLink ? `Meeting Link: ${booking.meetLink}` : "",
    location: booking.meetLink || event.locationValue || "",
    start: booking.dateTime,
    end: booking.endTime,
    method: "REQUEST",
  });

  const linkHtml = booking.meetLink
    ? `<p><strong>Meeting Link:</strong> <a href="${escapeHtml(booking.meetLink)}">${escapeHtml(booking.meetLink)}</a></p>`
    : "";

  await Promise.all([
    sendEmailSafe({
      to: booking.inviteeEmail,
      subject: `Rescheduled: ${event.title} with ${host.name || host.email}`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
          <h2 style="color: #1e3a8a;">Meeting Rescheduled</h2>
          <p>Hi ${escapeHtml(booking.inviteeName)},</p>
          <p>Your <strong>${escapeHtml(event.title)}</strong> with <strong>${escapeHtml(host.name || host.email)}</strong> has been moved to:</p>
          <p><strong>New Time:</strong> ${escapeHtml(formatReadableRange(booking.dateTime, booking.endTime, inviteeTz))}</p>
          ${linkHtml}
        </div>
      `,
      attachments: [ics],
    }),
    sendEmailSafe({
      to: host.email,
      subject: `Rescheduled: ${event.title} with ${booking.inviteeName}`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
          <h2 style="color: #1e3a8a;">Meeting Rescheduled</h2>
          <p><strong>${escapeHtml(event.title)}</strong> with ${escapeHtml(booking.inviteeName)} was moved to <strong>${escapeHtml(formatReadableRange(booking.dateTime, booking.endTime, hostTz))}</strong>.</p>
          ${linkHtml}
        </div>
      `,
      attachments: [ics],
    }),
  ]);
}
