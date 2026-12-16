"use client";

import { useState, useEffect, useMemo } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  CheckCircle,
  Clock,
  Globe,
  Loader2,
  MapPin,
  Phone,
  Video,
} from "lucide-react";
import { format } from "date-fns";
import { getAvailableSlots, createBooking } from "@/actions/bookings";
import {
  formatDateTimeDisplay,
  getSupportedTimeZones,
} from "@/lib/timezone";

function getLocationLabel(event) {
  switch (event.locationType) {
    case "phone":
      return event.locationValue ? `Phone: ${event.locationValue}` : "Phone Call";
    case "in_person":
      return event.locationValue ? event.locationValue : "In Person";
    case "custom":
      return "Video Conference";
    case "google_meet":
    default:
      return "Google Meet / Video Call";
  }
}

function LocationIcon({ locationType }) {
  if (locationType === "phone") return <Phone size={20} className="text-gray-400" />;
  if (locationType === "in_person") return <MapPin size={20} className="text-gray-400" />;
  return <Video size={20} className="text-gray-400" />;
}

export default function BookingClient({ event }) {
  const timeZones = useMemo(() => getSupportedTimeZones(), []);

  const [inviteeTimezone, setInviteeTimezone] = useState(
    event.user?.timezone || "UTC"
  );
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [timeSlots, setTimeSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [calendarSynced, setCalendarSynced] = useState(false);

  // Checkout state
  const [step, setStep] = useState(1); // 1 = Date & Slot, 2 = Invitee Details
  const [inviteeName, setInviteeName] = useState("");
  const [inviteeEmail, setInviteeEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  // Detect browser timezone on mount
  useEffect(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected) {
      setInviteeTimezone(detected);
    }
  }, []);

  // Fetch available slots for the chosen date & timezone in one server call
  useEffect(() => {
    if (!selectedDate) return;

    let cancelled = false;
    const loadSlots = async () => {
      setSlotsLoading(true);
      setSelectedSlot(null);
      try {
        const dateStr = format(selectedDate, "yyyy-MM-dd");
        const res = await getAvailableSlots(event.id, dateStr, inviteeTimezone);
        if (!cancelled) {
          setTimeSlots(res.slots || []);
          setCalendarSynced(Boolean(res.calendarSynced));
        }
      } catch (err) {
        console.error("Failed to load available slots:", err);
        if (!cancelled) {
          setTimeSlots([]);
        }
      } finally {
        if (!cancelled) {
          setSlotsLoading(false);
        }
      }
    };

    loadSlots();
    return () => {
      cancelled = true;
    };
  }, [selectedDate, event.id, inviteeTimezone]);

  const handleSchedule = async (e) => {
    e.preventDefault();
    if (!selectedSlot) return;

    setBookingLoading(true);
    setBookingError("");

    try {
      const booking = await createBooking({
        eventId: event.id,
        inviteeName,
        inviteeEmail,
        inviteeTimezone,
        startIso: selectedSlot.startIso,
        notes,
      });

      setConfirmedBooking(booking);
    } catch (err) {
      console.error("Failed to schedule booking:", err);
      setBookingError(err.message || "Failed to schedule booking.");
    } finally {
      setBookingLoading(false);
    }
  };

  const generateGoogleCalendarLink = () => {
    if (!confirmedBooking) return "#";

    const formatCalDate = (date) =>
      new Date(date).toISOString().replace(/-|:|\.\d\d\d/g, "");

    const detailsParts = [
      event.description || "",
      confirmedBooking.meetLink
        ? `Join the meeting: ${confirmedBooking.meetLink}`
        : "",
    ].filter(Boolean);

    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: `${event.title} with ${event.user?.name || "Host"}`,
      details: detailsParts.join("\n\n"),
      dates: `${formatCalDate(confirmedBooking.dateTime)}/${formatCalDate(
        confirmedBooking.endTime
      )}`,
      location: confirmedBooking.meetLink || event.locationValue || "",
    });

    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  };

  const hostInitials = (event.user?.name || event.user?.email || "H")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (confirmedBooking) {
    return (
      <div className="flex justify-center items-center min-h-[calc(100vh-80px)] bg-gray-50 p-4">
        <Card className="w-full max-w-4xl shadow-lg">
          <div className="grid grid-cols-1 md:grid-cols-2">
            <div className="p-8 border-b md:border-b-0 md:border-r bg-white rounded-t-lg md:rounded-l-lg md:rounded-tr-none">
              <div className="flex items-center gap-3 mb-4">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={event.user?.imageUrl || ""} alt={event.user?.name || "Host"} />
                  <AvatarFallback>{hostInitials}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm text-gray-500">
                    {event.user?.name || event.user?.username}
                  </p>
                  <h1 className="text-xl font-bold">{event.title}</h1>
                </div>
              </div>

              <div className="space-y-3 text-gray-600 text-sm">
                <div className="flex items-center gap-2">
                  <Clock size={18} /> {event.duration} min
                </div>
                <div className="flex items-center gap-2">
                  <LocationIcon locationType={event.locationType} />
                  <span>{getLocationLabel(event)}</span>
                </div>
                <div className="flex items-center gap-2 text-green-700 font-semibold">
                  <CalendarIcon size={18} />
                  <span>
                    {formatDateTimeDisplay(
                      confirmedBooking.dateTime,
                      inviteeTimezone,
                      {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      }
                    )}{" "}
                    at{" "}
                    {formatDateTimeDisplay(
                      confirmedBooking.dateTime,
                      inviteeTimezone,
                      { hour: "numeric", minute: "2-digit" }
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-gray-500">
                  <Globe size={16} /> {inviteeTimezone}
                </div>
              </div>
            </div>

            <div className="p-8 flex flex-col justify-center items-center text-center bg-white rounded-b-lg md:rounded-r-lg md:rounded-bl-none">
              <CheckCircle size={56} className="text-green-500 mb-4" />
              <h2 className="text-2xl font-bold mb-2">Booking Confirmed!</h2>
              <p className="text-sm text-gray-500 mb-6">
                A calendar invitation and email confirmation have been sent to{" "}
                <span className="font-medium text-gray-700">
                  {confirmedBooking.inviteeEmail}
                </span>
                .
              </p>

              {confirmedBooking.meetLink && (
                <div className="w-full bg-blue-50 p-4 rounded-lg border border-blue-100 mb-6">
                  <p className="text-sm text-blue-800 font-medium mb-1">
                    {confirmedBooking.meetLink.startsWith("http")
                      ? "Join the meeting via this link:"
                      : "Meeting location:"}
                  </p>
                  {confirmedBooking.meetLink.startsWith("http") ? (
                    <a
                      href={confirmedBooking.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 break-all hover:underline font-mono text-sm"
                    >
                      {confirmedBooking.meetLink}
                    </a>
                  ) : (
                    <p className="text-blue-700 text-sm">
                      {confirmedBooking.meetLink}
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 w-full">
                <a
                  href={generateGoogleCalendarLink()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1"
                >
                  <Button variant="outline" className="w-full gap-2">
                    <CalendarIcon size={16} /> Add to Google Calendar
                  </Button>
                </a>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setStep(1);
                    setSelectedDate(null);
                    setSelectedSlot(null);
                    setConfirmedBooking(null);
                    setNotes("");
                  }}
                  className="flex-1"
                >
                  Schedule another
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const maxBookingDate = new Date();
  maxBookingDate.setDate(
    maxBookingDate.getDate() + (event.user?.maxBookingDays || 60)
  );

  return (
    <div className="flex justify-center items-center min-h-[calc(100vh-80px)] bg-gray-50 p-4">
      <Card className="w-full max-w-5xl shadow-xl bg-white overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-3">
          {/* Left Panel: Host & Event Details */}
          <div className="p-8 border-b md:border-b-0 md:border-r md:col-span-1 border-gray-100">
            {step === 2 && (
              <Button
                variant="ghost"
                onClick={() => {
                  setStep(1);
                  setBookingError("");
                }}
                className="mb-4 gap-2 text-gray-500 hover:text-gray-900 pl-0"
              >
                <ArrowLeft size={16} /> Back
              </Button>
            )}

            <div className="flex items-center gap-3 mb-4">
              <Avatar className="h-11 w-11">
                <AvatarImage
                  src={event.user?.imageUrl || ""}
                  alt={event.user?.name || "Host"}
                />
                <AvatarFallback>{hostInitials}</AvatarFallback>
              </Avatar>
              <div>
                <p className="text-sm font-medium text-gray-500">
                  {event.user?.name || event.user?.username}
                </p>
                {event.user?.username && (
                  <p className="text-xs text-gray-400">@{event.user.username}</p>
                )}
              </div>
            </div>

            <h1 className="text-2xl font-bold mb-2">{event.title}</h1>
            {event.description && (
              <p className="text-sm text-gray-600 mb-5">{event.description}</p>
            )}

            <div className="space-y-4 text-gray-600 text-sm">
              <div className="flex items-center gap-3">
                <Clock size={18} className="text-gray-400 shrink-0" />
                <span className="font-medium">{event.duration} mins</span>
              </div>
              <div className="flex items-center gap-3">
                <LocationIcon locationType={event.locationType} />
                <span className="font-medium">{getLocationLabel(event)}</span>
              </div>
              {selectedSlot && (
                <div className="flex items-center gap-3 text-blue-600 font-semibold pt-2 border-t">
                  <CalendarIcon size={18} className="shrink-0" />
                  <span>
                    {formatDateTimeDisplay(
                      selectedSlot.startIso,
                      inviteeTimezone,
                      { weekday: "short", month: "short", day: "numeric" }
                    )}{" "}
                    at {selectedSlot.label}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Slot Selection or Details Form */}
          <div className="p-8 md:col-span-2">
            {step === 1 ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b">
                  <h3 className="font-semibold text-lg">
                    Select a Date &amp; Time
                  </h3>
                  <div className="flex items-center gap-2 min-w-[220px]">
                    <Globe size={16} className="text-gray-400 shrink-0" />
                    <Select
                      value={inviteeTimezone}
                      onValueChange={(val) => setInviteeTimezone(val)}
                    >
                      <SelectTrigger className="w-full h-8 text-xs">
                        <SelectValue placeholder="Timezone" />
                      </SelectTrigger>
                      <SelectContent>
                        {timeZones.map((tz) => (
                          <SelectItem key={tz} value={tz}>
                            {tz}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex flex-col md:flex-row gap-8">
                  <div className="flex justify-center md:justify-start">
                    <div className="border rounded-lg p-2 inline-block">
                      <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={(date) => setSelectedDate(date || null)}
                        disabled={(date) => {
                          const today = new Date();
                          today.setHours(0, 0, 0, 0);
                          return date < today || date > maxBookingDate;
                        }}
                        className="rounded-md border-0"
                      />
                    </div>
                  </div>

                  <div className="flex-1 max-h-[380px] overflow-y-auto">
                    {selectedDate ? (
                      <>
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="font-medium text-gray-800">
                            {format(selectedDate, "EEEE, MMMM d")}
                          </h4>
                          {calendarSynced && (
                            <span className="text-[11px] text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
                              Live calendar synced
                            </span>
                          )}
                        </div>

                        {slotsLoading ? (
                          <div className="flex items-center justify-center py-10 text-gray-500 text-sm gap-2">
                            <Loader2 size={16} className="animate-spin" />{" "}
                            Checking availability...
                          </div>
                        ) : timeSlots.length === 0 ? (
                          <div className="text-gray-500 text-sm py-6 text-center bg-gray-50 rounded-lg border border-dashed">
                            No available slots on this day.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2.5">
                            {timeSlots.map((slot) => {
                              const isSelected =
                                selectedSlot?.startIso === slot.startIso;
                              return (
                                <Button
                                  key={slot.startIso}
                                  variant={isSelected ? "default" : "outline"}
                                  className={
                                    isSelected
                                      ? "bg-blue-600 hover:bg-blue-700 text-white"
                                      : ""
                                  }
                                  onClick={() => setSelectedSlot(slot)}
                                >
                                  {slot.label}
                                </Button>
                              );
                            })}
                          </div>
                        )}

                        {selectedSlot && (
                          <Button
                            className="mt-6 w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                            onClick={() => setStep(2)}
                          >
                            Next
                          </Button>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center justify-center h-full min-h-[200px] text-gray-400 text-sm">
                        Select a date to view available times
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSchedule}
                className="space-y-5 max-w-md mx-auto"
              >
                <h3 className="font-semibold text-xl border-b pb-2">
                  Enter Your Details
                </h3>

                {bookingError && (
                  <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm">
                    {bookingError}
                  </div>
                )}

                <div>
                  <Label htmlFor="inviteeName">Your Name</Label>
                  <Input
                    id="inviteeName"
                    type="text"
                    placeholder="Full Name"
                    required
                    disabled={bookingLoading}
                    value={inviteeName}
                    onChange={(e) => setInviteeName(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="inviteeEmail">Your Email</Label>
                  <Input
                    id="inviteeEmail"
                    type="email"
                    placeholder="email@example.com"
                    required
                    disabled={bookingLoading}
                    value={inviteeEmail}
                    onChange={(e) => setInviteeEmail(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="notes">Notes (Optional)</Label>
                  <Textarea
                    id="notes"
                    placeholder="Share anything that will help prepare for our meeting."
                    disabled={bookingLoading}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={bookingLoading}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2"
                >
                  {bookingLoading ? "Scheduling..." : "Schedule Event"}
                </Button>
              </form>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
