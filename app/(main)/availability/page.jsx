"use client";

import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Plus, Trash2 } from "lucide-react";
import {
  getAvailability,
  updateAvailability,
  upsertDateOverride,
  deleteDateOverride,
} from "@/actions/availability";
import { DAYS_OF_WEEK, getSupportedTimeZones } from "@/lib/timezone";

export default function AvailabilityPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [dateOverrides, setDateOverrides] = useState([]);

  // Date override quick-add form state
  const [overrideDate, setOverrideDate] = useState("");
  const [overrideAvailable, setOverrideAvailable] = useState(false);
  const [overrideStart, setOverrideStart] = useState("10:00");
  const [overrideEnd, setOverrideEnd] = useState("14:00");
  const [overrideSaving, setOverrideSaving] = useState(false);

  const timeZones = useMemo(() => getSupportedTimeZones(), []);

  const { register, handleSubmit, reset, watch, setValue } = useForm({
    defaultValues: {
      timezone: "UTC",
      timeGap: "0",
      minNoticeMinutes: "60",
      maxBookingDays: "60",
      schedule: {
        Monday: { available: true, start: "09:00", end: "17:00" },
        Tuesday: { available: true, start: "09:00", end: "17:00" },
        Wednesday: { available: true, start: "09:00", end: "17:00" },
        Thursday: { available: true, start: "09:00", end: "17:00" },
        Friday: { available: true, start: "09:00", end: "17:00" },
        Saturday: { available: false, start: "09:00", end: "17:00" },
        Sunday: { available: false, start: "09:00", end: "17:00" },
      },
    },
  });

  useEffect(() => {
    const fetchAvailability = async () => {
      try {
        const data = await getAvailability();
        const schedule = {};
        for (const day of DAYS_OF_WEEK) {
          const item = data.availabilities?.find((a) => a.day === day);
          schedule[day] = item
            ? {
                available: Boolean(item.available),
                start: item.startTime,
                end: item.endTime,
              }
            : {
                available: day !== "Saturday" && day !== "Sunday",
                start: "09:00",
                end: "17:00",
              };
        }

        const browserTz =
          Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        const resolvedTz =
          data.settings?.timezone && data.settings.timezone !== "UTC"
            ? data.settings.timezone
            : browserTz;

        reset({
          timezone: resolvedTz,
          timeGap: String(data.settings?.timeGap ?? 0),
          minNoticeMinutes: String(data.settings?.minNoticeMinutes ?? 60),
          maxBookingDays: String(data.settings?.maxBookingDays ?? 60),
          schedule,
        });
        setDateOverrides(data.dateOverrides || []);
      } catch (err) {
        console.error("Failed to load availability:", err);
        setFeedback({
          type: "error",
          message: err.message || "Failed to load availability",
        });
      } finally {
        setLoading(false);
      }
    };
    fetchAvailability();
  }, [reset]);

  const onSubmit = async (values) => {
    setSaving(true);
    setFeedback({ type: "", message: "" });
    try {
      await updateAvailability({
        schedule: values.schedule,
        timezone: values.timezone,
        timeGap: Number(values.timeGap),
        minNoticeMinutes: Number(values.minNoticeMinutes),
        maxBookingDays: Number(values.maxBookingDays),
      });
      setFeedback({
        type: "success",
        message: "Availability and smart scheduling rules saved!",
      });
    } catch (err) {
      console.error("Failed to save availability:", err);
      setFeedback({
        type: "error",
        message: err.message || "Failed to save availability",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddOverride = async (e) => {
    e.preventDefault();
    if (!overrideDate) return;
    setOverrideSaving(true);
    setFeedback({ type: "", message: "" });
    try {
      const saved = await upsertDateOverride({
        date: overrideDate,
        available: overrideAvailable,
        startTime: overrideAvailable ? overrideStart : null,
        endTime: overrideAvailable ? overrideEnd : null,
      });
      setDateOverrides((prev) => {
        const filtered = prev.filter((o) => o.date !== saved.date);
        return [...filtered, saved].sort((a, b) => a.date.localeCompare(b.date));
      });
      setOverrideDate("");
      setFeedback({
        type: "success",
        message: `Date override saved for ${saved.date}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Failed to add date override",
      });
    } finally {
      setOverrideSaving(false);
    }
  };

  const handleDeleteOverride = async (id) => {
    try {
      await deleteDateOverride(id);
      setDateOverrides((prev) => prev.filter((o) => o.id !== id));
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Failed to delete date override",
      });
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center p-12 text-gray-500">
        <Loader2 className="animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
          Availability
        </h1>
        <p className="text-gray-500 mt-1">
          Configure your timezone, weekly hours, smart buffers, and specific date overrides.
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

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Smart Scheduling Preferences</CardTitle>
            <CardDescription>
              Prevent back-to-back fatigue and last-minute surprises.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Your Timezone</Label>
              <Select
                value={watch("timezone")}
                onValueChange={(val) => setValue("timezone", val)}
                disabled={saving}
              >
                <SelectTrigger className="w-full mt-1">
                  <SelectValue placeholder="Select timezone" />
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

            <div>
              <Label>Buffer Between Meetings</Label>
              <Select
                value={watch("timeGap")}
                onValueChange={(val) => setValue("timeGap", val)}
                disabled={saving}
              >
                <SelectTrigger className="w-full mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">No buffer</SelectItem>
                  <SelectItem value="5">5 minutes</SelectItem>
                  <SelectItem value="10">10 minutes</SelectItem>
                  <SelectItem value="15">15 minutes</SelectItem>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="45">45 minutes</SelectItem>
                  <SelectItem value="60">60 minutes</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Minimum Scheduling Notice</Label>
              <Select
                value={watch("minNoticeMinutes")}
                onValueChange={(val) => setValue("minNoticeMinutes", val)}
                disabled={saving}
              >
                <SelectTrigger className="w-full mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">No minimum notice</SelectItem>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="60">1 hour</SelectItem>
                  <SelectItem value="120">2 hours</SelectItem>
                  <SelectItem value="240">4 hours</SelectItem>
                  <SelectItem value="1440">24 hours</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Booking Horizon</Label>
              <Select
                value={watch("maxBookingDays")}
                onValueChange={(val) => setValue("maxBookingDays", val)}
                disabled={saving}
              >
                <SelectTrigger className="w-full mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Up to 7 days ahead</SelectItem>
                  <SelectItem value="14">Up to 14 days ahead</SelectItem>
                  <SelectItem value="30">Up to 30 days ahead</SelectItem>
                  <SelectItem value="60">Up to 60 days ahead</SelectItem>
                  <SelectItem value="90">Up to 90 days ahead</SelectItem>
                  <SelectItem value="180">Up to 180 days ahead</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Weekly Schedule</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {DAYS_OF_WEEK.map((day) => {
              const isDayAvailable = Boolean(watch(`schedule.${day}.available`));
              return (
                <div
                  key={day}
                  className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 border-b last:border-0 hover:bg-gray-50 transition rounded-md"
                >
                  <div className="w-40 flex items-center space-x-2">
                    <Checkbox
                      id={`check-${day}`}
                      checked={isDayAvailable}
                      onCheckedChange={(checked) =>
                        setValue(`schedule.${day}.available`, Boolean(checked))
                      }
                      disabled={saving}
                    />
                    <Label htmlFor={`check-${day}`} className="cursor-pointer">
                      {day}
                    </Label>
                  </div>

                  {isDayAvailable ? (
                    <div className="flex items-center gap-2">
                      <Input
                        type="time"
                        className="w-34"
                        disabled={saving}
                        {...register(`schedule.${day}.start`)}
                      />
                      <span className="text-gray-400">-</span>
                      <Input
                        type="time"
                        className="w-34"
                        disabled={saving}
                        {...register(`schedule.${day}.end`)}
                      />
                    </div>
                  ) : (
                    <span className="text-sm text-gray-400 italic">
                      Unavailable
                    </span>
                  )}
                </div>
              );
            })}

            <div className="pt-4">
              <Button
                type="submit"
                className="bg-blue-600 text-white hover:bg-blue-700"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Availability"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Date Overrides</CardTitle>
          <CardDescription>
            Block holidays or set custom working hours for specific dates.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleAddOverride}
            className="flex flex-col md:flex-row md:items-end gap-3 p-4 bg-gray-50 rounded-lg border"
          >
            <div>
              <Label htmlFor="overrideDate">Date</Label>
              <Input
                id="overrideDate"
                type="date"
                value={overrideDate}
                onChange={(e) => setOverrideDate(e.target.value)}
                required
                className="mt-1 bg-white"
              />
            </div>

            <div className="flex items-center space-x-2 pb-2">
              <Checkbox
                id="overrideAvailable"
                checked={overrideAvailable}
                onCheckedChange={(val) => setOverrideAvailable(Boolean(val))}
              />
              <Label htmlFor="overrideAvailable" className="cursor-pointer">
                Available with custom hours
              </Label>
            </div>

            {overrideAvailable && (
              <div className="flex items-center gap-2">
                <Input
                  type="time"
                  value={overrideStart}
                  onChange={(e) => setOverrideStart(e.target.value)}
                  className="w-32 bg-white"
                />
                <span>-</span>
                <Input
                  type="time"
                  value={overrideEnd}
                  onChange={(e) => setOverrideEnd(e.target.value)}
                  className="w-32 bg-white"
                />
              </div>
            )}

            <Button
              type="submit"
              variant="outline"
              disabled={overrideSaving || !overrideDate}
              className="gap-1.5"
            >
              <Plus size={16} />
              {overrideSaving ? "Adding..." : "Add Override"}
            </Button>
          </form>

          {dateOverrides.length === 0 ? (
            <p className="text-sm text-gray-500">No date overrides configured.</p>
          ) : (
            <div className="divide-y border rounded-lg">
              {dateOverrides.map((ov) => (
                <div
                  key={ov.id}
                  className="flex items-center justify-between p-3 text-sm"
                >
                  <div>
                    <span className="font-medium text-gray-800">{ov.date}</span>
                    <span className="ml-3 text-gray-500">
                      {ov.available
                        ? `${ov.startTime} - ${ov.endTime}`
                        : "Unavailable (Blocked)"}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleDeleteOverride(ov.id)}
                    className="text-red-500 hover:text-red-700"
                    title="Remove override"
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
