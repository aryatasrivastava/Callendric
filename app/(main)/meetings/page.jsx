"use client";

import { useState, useEffect, useCallback } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar as DatePicker } from "@/components/ui/calendar";
import {
  Calendar,
  CalendarClock,
  Clock,
  Globe,
  Loader2,
  MapPin,
  Video,
  XCircle,
} from "lucide-react";
import { format } from "date-fns";
import {
  getMeetings,
  cancelMeeting,
  rescheduleMeeting,
} from "@/actions/meetings";
import { getAvailableSlots } from "@/actions/bookings";
import { formatDateTimeDisplay } from "@/lib/timezone";

export default function MeetingsPage() {
  const [bookings, setBookings] = useState([]);
  const [timeZone, setTimeZone] = useState("UTC");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Inline cancel state
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  // Inline reschedule state
  const [reschedulingBooking, setReschedulingBooking] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState(null);
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlotIso, setSelectedSlotIso] = useState(null);
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);

  const loadBookings = useCallback(async () => {
    try {
      const data = await getMeetings();
      setBookings(data.meetings || []);
      setTimeZone(data.timeZone || "UTC");
    } catch (err) {
      console.error("Failed to load bookings:", err);
      setFeedback({
        type: "error",
        message: err.message || "Failed to load meetings.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    if (!reschedulingBooking || !rescheduleDate) return;

    let cancelled = false;
    const fetchSlots = async () => {
      setSlotsLoading(true);
      setSelectedSlotIso(null);
      try {
        const res = await getAvailableSlots(
          reschedulingBooking.event.id,
          format(rescheduleDate, "yyyy-MM-dd"),
          timeZone
        );
        if (!cancelled) {
          setRescheduleSlots(res.slots || []);
        }
      } catch (err) {
        console.error("Failed to load reschedule slots:", err);
        if (!cancelled) setRescheduleSlots([]);
      } finally {
        if (!cancelled) setSlotsLoading(false);
      }
    };

    fetchSlots();
    return () => {
      cancelled = true;
    };
  }, [reschedulingBooking, rescheduleDate, timeZone]);

  const handleConfirmCancel = async (bookingId) => {
    setCancelSubmitting(true);
    setFeedback({ type: "", message: "" });
    try {
      await cancelMeeting(bookingId, cancelReason);
      setCancellingId(null);
      setCancelReason("");
      setFeedback({
        type: "success",
        message: "Meeting cancelled and cancellation emails sent.",
      });
      await loadBookings();
    } catch (err) {
      console.error("Failed to cancel meeting:", err);
      setFeedback({
        type: "error",
        message: err.message || "Failed to cancel meeting.",
      });
    } finally {
      setCancelSubmitting(false);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!reschedulingBooking || !selectedSlotIso) return;
    setRescheduleSubmitting(true);
    setFeedback({ type: "", message: "" });
    try {
      await rescheduleMeeting(reschedulingBooking.id, selectedSlotIso);
      setReschedulingBooking(null);
      setRescheduleDate(null);
      setRescheduleSlots([]);
      setSelectedSlotIso(null);
      setFeedback({
        type: "success",
        message: "Meeting rescheduled and updated invites sent.",
      });
      await loadBookings();
    } catch (err) {
      console.error("Failed to reschedule meeting:", err);
      setFeedback({
        type: "error",
        message: err.message || "Failed to reschedule meeting.",
      });
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  const now = new Date();
  const upcomingBookings = bookings
    .filter((b) => b.status === "scheduled" && new Date(b.dateTime) >= now)
    .sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));

  const pastBookings = bookings
    .filter((b) => b.status === "cancelled" || new Date(b.dateTime) < now)
    .sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime));

  const renderMeetingCard = (meeting, isPast) => {
    const isCancelling = cancellingId === meeting.id;
    const isRescheduling = reschedulingBooking?.id === meeting.id;
    const isCancelled = meeting.status === "cancelled";

    return (
      <Card
        key={meeting.id}
        className={`hover:shadow-md transition flex flex-col justify-between ${
          isCancelled ? "opacity-70 bg-gray-50" : ""
        }`}
      >
        <CardHeader>
          <div className="flex justify-between items-start gap-2">
            <div>
              <CardTitle className="text-xl">
                {meeting.event?.title || "Meeting"}
                {isCancelled && (
                  <span className="text-sm font-semibold text-red-500 ml-2">
                    (Cancelled)
                  </span>
                )}
              </CardTitle>
              <p className="text-sm text-gray-600 mt-1">
                with <span className="font-medium">{meeting.inviteeName}</span>{" "}
                <span className="text-gray-400">({meeting.inviteeEmail})</span>
              </p>
            </div>
            {meeting.event?.duration && (
              <span className="text-xs font-medium bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full shrink-0">
                {meeting.event.duration} mins
              </span>
            )}
          </div>
          {meeting.notes && (
            <p className="text-sm text-gray-500 italic mt-2">
              &quot;{meeting.notes}&quot;
            </p>
          )}
          {meeting.cancelReason && (
            <p className="text-xs text-red-600 mt-1">
              Cancellation reason: {meeting.cancelReason}
            </p>
          )}
        </CardHeader>

        <CardContent className="space-y-2 text-sm text-gray-700">
          <div className="flex items-center gap-2">
            <Calendar size={16} className="text-gray-400" />
            <span>
              {formatDateTimeDisplay(meeting.dateTime, timeZone, {
                weekday: "short",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-gray-400" />
            <span>
              {formatDateTimeDisplay(meeting.dateTime, timeZone, {
                hour: "numeric",
                minute: "2-digit",
              })}
              {meeting.endTime
                ? ` - ${formatDateTimeDisplay(meeting.endTime, timeZone, {
                    hour: "numeric",
                    minute: "2-digit",
                  })}`
                : ""}
            </span>
          </div>
          {meeting.inviteeTimezone && (
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Globe size={14} className="text-gray-400" />
              <span>Invitee timezone: {meeting.inviteeTimezone}</span>
            </div>
          )}
          {!isCancelled && meeting.meetLink && (
            meeting.meetLink.startsWith("http") ? (
              <a
                href={meeting.meetLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-blue-600 hover:underline pt-1"
              >
                <Video size={16} /> Join Meeting
              </a>
            ) : (
              <div className="flex items-center gap-2 text-gray-600 pt-1">
                <MapPin size={16} /> {meeting.meetLink}
              </div>
            )
          )}

          {isRescheduling && (
            <div className="mt-4 p-4 border rounded-lg bg-gray-50 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-gray-800">
                  Pick a new date & time ({timeZone})
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setReschedulingBooking(null);
                    setRescheduleDate(null);
                    setRescheduleSlots([]);
                    setSelectedSlotIso(null);
                  }}
                >
                  Close
                </Button>
              </div>
              <div className="flex justify-center bg-white rounded-md border p-2">
                <DatePicker
                  mode="single"
                  selected={rescheduleDate}
                  onSelect={(d) => setRescheduleDate(d)}
                  disabled={(date) => {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    return date < today;
                  }}
                />
              </div>

              {rescheduleDate && (
                <div>
                  <p className="text-xs font-medium text-gray-600 mb-2">
                    Available times on {format(rescheduleDate, "MMM d, yyyy")}
                  </p>
                  {slotsLoading ? (
                    <div className="flex items-center gap-2 text-xs text-gray-500 py-2">
                      <Loader2 size={14} className="animate-spin" /> Loading slots...
                    </div>
                  ) : rescheduleSlots.length === 0 ? (
                    <p className="text-xs text-gray-500">
                      No available slots on this date.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 max-h-40 overflow-y-auto">
                      {rescheduleSlots.map((slot) => (
                        <Button
                          key={slot.startIso}
                          size="sm"
                          variant={
                            selectedSlotIso === slot.startIso
                              ? "default"
                              : "outline"
                          }
                          onClick={() => setSelectedSlotIso(slot.startIso)}
                        >
                          {slot.label}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {selectedSlotIso && (
                <Button
                  size="sm"
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  disabled={rescheduleSubmitting}
                  onClick={handleConfirmReschedule}
                >
                  {rescheduleSubmitting
                    ? "Rescheduling..."
                    : "Confirm New Time"}
                </Button>
              )}
            </div>
          )}

          {isCancelling && (
            <div className="mt-4 p-4 border border-red-200 rounded-lg bg-red-50/70 space-y-3">
              <div>
                <Label htmlFor={`cancel-reason-${meeting.id}`} className="text-xs text-red-900">
                  Cancellation reason (optional)
                </Label>
                <Input
                  id={`cancel-reason-${meeting.id}`}
                  placeholder="e.g., Need to move to next week"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="mt-1 bg-white"
                  disabled={cancelSubmitting}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="destructive"
                  className="flex-1 bg-red-600 hover:bg-red-700"
                  disabled={cancelSubmitting}
                  onClick={() => handleConfirmCancel(meeting.id)}
                >
                  {cancelSubmitting ? "Cancelling..." : "Confirm Cancel"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={cancelSubmitting}
                  onClick={() => {
                    setCancellingId(null);
                    setCancelReason("");
                  }}
                >
                  Keep
                </Button>
              </div>
            </div>
          )}
        </CardContent>

        {!isPast && !isCancelled && !isCancelling && (
          <CardFooter className="flex gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 gap-1.5"
              onClick={() => {
                setCancellingId(null);
                setReschedulingBooking(meeting);
                setRescheduleDate(new Date(meeting.dateTime));
              }}
            >
              <CalendarClock size={14} /> Reschedule
            </Button>
            <Button
              variant="destructive"
              size="sm"
              className="flex-1 gap-1.5 bg-red-500 hover:bg-red-600"
              onClick={() => {
                setReschedulingBooking(null);
                setCancellingId(meeting.id);
              }}
            >
              <XCircle size={14} /> Cancel
            </Button>
          </CardFooter>
        )}
      </Card>
    );
  };

  if (loading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
          Meetings
        </h1>
        <p className="text-sm text-gray-500 flex items-center gap-1.5">
          <Globe size={14} /> Shown in <span className="font-medium text-gray-700">{timeZone}</span>
        </p>
      </div>

      {feedback.message && (
        <div
          className={`p-3 rounded-lg text-sm border ${
            feedback.type === "success"
              ? "bg-green-50 border-green-200 text-green-700"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {feedback.message}
        </div>
      )}

      <Tabs defaultValue="upcoming" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2 mb-8">
          <TabsTrigger value="upcoming">
            Upcoming ({upcomingBookings.length})
          </TabsTrigger>
          <TabsTrigger value="past">
            Past &amp; Cancelled ({pastBookings.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="space-y-4">
          {upcomingBookings.length === 0 ? (
            <div className="p-8 text-center bg-gray-50 rounded-lg border border-dashed text-gray-500">
              No upcoming meetings.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {upcomingBookings.map((b) => renderMeetingCard(b, false))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="past" className="space-y-4">
          {pastBookings.length === 0 ? (
            <div className="p-8 text-center bg-gray-50 rounded-lg border border-dashed text-gray-500">
              No past meetings.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {pastBookings.map((b) => renderMeetingCard(b, true))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
