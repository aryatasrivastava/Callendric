import { clerkClient } from "@clerk/nextjs/server";

const GOOGLE_CALENDAR_API = "https://www.googleapis.com/calendar/v3";

/**
 * Retrieve a valid Google OAuth access token for a Clerk user if available.
 * Requires Google OAuth with Calendar scopes enabled in Clerk.
 */
export async function getGoogleAccessToken(clerkUserId) {
  if (!clerkUserId) return null;

  try {
    const client = await clerkClient();
    const response = await client.users.getUserOauthAccessToken(
      clerkUserId,
      "google"
    );
    const tokens = response?.data || response || [];
    const firstToken = Array.isArray(tokens) ? tokens[0] : null;
    if (!firstToken?.token) return null;

    // Verify Calendar scope is present if Clerk returns scopes
    if (
      Array.isArray(firstToken.scopes) &&
      firstToken.scopes.length > 0 &&
      !firstToken.scopes.some((s) => s.includes("calendar"))
    ) {
      return null;
    }

    return firstToken.token;
  } catch {
    return null;
  }
}

/**
 * Check whether the host has an active Google Calendar OAuth token.
 */
export async function getGoogleCalendarStatus(clerkUserId) {
  const token = await getGoogleAccessToken(clerkUserId);
  if (!token) {
    return { connected: false };
  }

  try {
    const res = await fetch(`${GOOGLE_CALENDAR_API}/users/me/calendarList?maxResults=1`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    return { connected: res.ok };
  } catch {
    return { connected: false };
  }
}

/**
 * Query busy intervals on the host's primary Google Calendar.
 */
export async function getGoogleBusyIntervals(clerkUserId, timeMinIso, timeMaxIso) {
  const token = await getGoogleAccessToken(clerkUserId);
  if (!token) {
    return { connected: false, busy: [] };
  }

  try {
    const res = await fetch(`${GOOGLE_CALENDAR_API}/freeBusy`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        timeMin: timeMinIso,
        timeMax: timeMaxIso,
        items: [{ id: "primary" }],
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      return { connected: false, busy: [] };
    }

    const data = await res.json();
    const busyRaw = data?.calendars?.primary?.busy || [];
    return {
      connected: true,
      busy: busyRaw.map((interval) => ({
        start: new Date(interval.start),
        end: new Date(interval.end),
      })),
    };
  } catch {
    return { connected: false, busy: [] };
  }
}

/**
 * Create a Google Calendar event (optionally with an auto-generated Google Meet link).
 */
export async function createGoogleCalendarEvent({
  clerkUserId,
  summary,
  description,
  startIso,
  endIso,
  inviteeEmail,
  inviteeName,
  timeZone = "UTC",
  includeMeet = true,
  location,
}) {
  const token = await getGoogleAccessToken(clerkUserId);
  if (!token) return null;

  try {
    const body = {
      summary,
      description: description || "",
      start: { dateTime: startIso, timeZone },
      end: { dateTime: endIso, timeZone },
      attendees: inviteeEmail
        ? [{ email: inviteeEmail, displayName: inviteeName || undefined }]
        : [],
    };

    if (location) {
      body.location = location;
    }

    if (includeMeet) {
      body.conferenceData = {
        createRequest: {
          requestId: `callendric-${crypto.randomUUID()}`,
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      };
    }

    const query = includeMeet ? "?conferenceDataVersion=1&sendUpdates=all" : "?sendUpdates=all";
    const res = await fetch(`${GOOGLE_CALENDAR_API}/calendars/primary/events${query}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      return null;
    }

    const created = await res.json();
    const meetLink =
      created.hangoutLink ||
      created.conferenceData?.entryPoints?.find((ep) => ep.entryPointType === "video")?.uri ||
      null;

    return {
      calendarEventId: created.id || null,
      meetLink,
    };
  } catch {
    return null;
  }
}

/**
 * Update an existing Google Calendar event's start/end time (used for rescheduling).
 */
export async function updateGoogleCalendarEvent(
  clerkUserId,
  calendarEventId,
  { startIso, endIso, timeZone = "UTC" }
) {
  if (!calendarEventId) return false;
  const token = await getGoogleAccessToken(clerkUserId);
  if (!token) return false;

  try {
    const res = await fetch(
      `${GOOGLE_CALENDAR_API}/calendars/primary/events/${encodeURIComponent(calendarEventId)}?sendUpdates=all`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          start: { dateTime: startIso, timeZone },
          end: { dateTime: endIso, timeZone },
        }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Delete a Google Calendar event when a booking is cancelled.
 */
export async function deleteGoogleCalendarEvent(clerkUserId, calendarEventId) {
  if (!calendarEventId) return false;
  const token = await getGoogleAccessToken(clerkUserId);
  if (!token) return false;

  try {
    const res = await fetch(
      `${GOOGLE_CALENDAR_API}/calendars/primary/events/${encodeURIComponent(calendarEventId)}?sendUpdates=all`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    return res.ok || res.status === 404 || res.status === 410;
  } catch {
    return false;
  }
}
