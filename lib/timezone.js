const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

/**
 * Validate whether a string is a supported IANA timezone identifier.
 */
export function isValidTimeZone(timeZone) {
  if (!timeZone || typeof timeZone !== "string") return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Get the weekday name ("Monday"..."Sunday") for a YYYY-MM-DD date string.
 * Uses UTC noon so timezone offsets never shift the calendar day.
 */
export function getWeekdayForDateString(dateStr) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return WEEKDAYS[utcNoon.getUTCDay()];
}

/**
 * Extract date/time numeric parts of a Date as viewed in a specific IANA timezone.
 */
export function getZonedParts(date, timeZone = "UTC") {
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const map = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }

  // Some ICU builds format midnight as "24" when hour12 is false
  const hour = map.hour === "24" ? 0 : Number(map.hour);

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour,
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

/**
 * Compute the UTC offset in milliseconds for a given UTC instant in a timezone.
 * Positive means ahead of UTC (e.g. +05:30 => +19800000).
 */
function getTimeZoneOffsetMs(utcDate, timeZone) {
  const zoned = getZonedParts(utcDate, timeZone);
  const asUtc = Date.UTC(
    zoned.year,
    zoned.month - 1,
    zoned.day,
    zoned.hour,
    zoned.minute,
    zoned.second
  );
  return asUtc - utcDate.getTime();
}

/**
 * Convert a local wall-clock date ("YYYY-MM-DD") and time ("HH:mm") in a specific
 * IANA timezone into an exact UTC Date instance.
 */
export function zonedDateTimeToUtc(dateStr, timeStr, timeZone = "UTC") {
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = timeStr.split(":").map(Number);

  const naiveUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  // Two-pass offset refinement handles DST transitions accurately
  const offset1 = getTimeZoneOffsetMs(new Date(naiveUtcMs), tz);
  const candidate1 = naiveUtcMs - offset1;
  const offset2 = getTimeZoneOffsetMs(new Date(candidate1), tz);
  return new Date(naiveUtcMs - offset2);
}

/**
 * Format a UTC Date into "YYYY-MM-DD" in the target timezone.
 */
export function formatDateKeyInTimeZone(date, timeZone = "UTC") {
  const p = getZonedParts(new Date(date), timeZone);
  return `${String(p.year).padStart(4, "0")}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/**
 * Format a UTC Date into "HH:mm" (24h) in the target timezone.
 */
export function formatTime24InTimeZone(date, timeZone = "UTC") {
  const p = getZonedParts(new Date(date), timeZone);
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

/**
 * Format a UTC Date for human-readable display in the target timezone.
 */
export function formatDateTimeDisplay(date, timeZone = "UTC", options = {}) {
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    ...options,
  }).format(new Date(date));
}

/**
 * Return a list of supported IANA timezones, falling back to a common list if needed.
 */
export function getSupportedTimeZones() {
  if (typeof Intl.supportedValuesOf === "function") {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      // ignore and fall back
    }
  }
  return [
    "UTC",
    "America/New_York",
    "America/Chicago",
    "America/Denver",
    "America/Los_Angeles",
    "Europe/London",
    "Europe/Berlin",
    "Asia/Dubai",
    "Asia/Kolkata",
    "Asia/Singapore",
    "Asia/Tokyo",
    "Australia/Sydney",
  ];
}
