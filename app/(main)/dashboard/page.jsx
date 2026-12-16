"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Video,
} from "lucide-react";
import { getDashboardStats } from "@/actions/meetings";
import { formatDateTimeDisplay } from "@/lib/timezone";

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalEvents: 0,
    upcomingMeetingsCount: 0,
    completedMeetingsCount: 0,
    username: null,
    timezone: "UTC",
    googleCalendarConnected: false,
  });
  const [upcomingMeetings, setUpcomingMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function fetchStats() {
      try {
        const data = await getDashboardStats();
        setStats({
          totalEvents: data.totalEvents,
          upcomingMeetingsCount: data.upcomingMeetingsCount,
          completedMeetingsCount: data.completedMeetingsCount || 0,
          username: data.username,
          timezone: data.timezone || "UTC",
          googleCalendarConnected: Boolean(data.googleCalendarConnected),
        });
        setUpcomingMeetings(data.upcomingMeetings || []);
      } catch (err) {
        console.error("Failed to load dashboard stats:", err);
        setError(err.message || "Failed to load dashboard data.");
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  const handleCopyProfileLink = () => {
    if (!stats.username) return;
    const url = `${window.location.origin}/${stats.username}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            Dashboard
          </h1>
          <p className="text-sm text-gray-500 mt-1 flex items-center gap-2">
            <Globe size={14} /> Active timezone: <span className="font-medium text-gray-700">{stats.timezone}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/availability">
            <Button variant="outline" size="sm">
              Configure Availability
            </Button>
          </Link>
          <Link href="/events?create=true">
            <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
              + New Event
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {stats.username && (
        <Card className="bg-blue-50/70 border-blue-200">
          <CardContent className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-blue-900">
                Your Public Scheduling Page
              </p>
              <p className="text-sm text-blue-700 break-all">
                /{stats.username}
              </p>
              <p className="text-xs text-gray-600 mt-1 flex items-center gap-1.5">
                <CalendarCheck size={14} className={stats.googleCalendarConnected ? "text-green-600" : "text-amber-600"} />
                {stats.googleCalendarConnected
                  ? "Google Calendar connected: real Google Meet links & busy conflict checks active."
                  : "Google Calendar not linked via Clerk OAuth: using built-in availability checks & unique meeting rooms."}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyProfileLink}
                className="bg-white"
              >
                {copied ? (
                  <>
                    <Check size={14} className="mr-1.5 text-green-600" /> Copied
                  </>
                ) : (
                  <>
                    <Copy size={14} className="mr-1.5" /> Copy Link
                  </>
                )}
              </Button>
              <Link href={`/${stats.username}`} target="_blank">
                <Button size="sm" variant="secondary" className="gap-1.5">
                  <ExternalLink size={14} /> Preview
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="hover:shadow-md transition">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              Total Events
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">
              {stats.totalEvents}
            </div>
            <p className="text-xs text-gray-400 mt-1">Active event types</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              Upcoming Meetings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">
              {stats.upcomingMeetingsCount}
            </div>
            <p className="text-xs text-gray-400 mt-1">Scheduled for future</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              Completed Meetings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-indigo-600">
              {stats.completedMeetingsCount}
            </div>
            <p className="text-xs text-gray-400 mt-1">Past scheduled sessions</p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-semibold text-gray-800">
            Upcoming Meetings
          </h2>
          <Link
            href="/meetings"
            className="text-sm text-blue-600 hover:underline flex items-center"
          >
            View All <ArrowRight size={14} className="ml-1" />
          </Link>
        </div>

        {upcomingMeetings.length === 0 ? (
          <div className="p-8 text-center bg-gray-50 rounded-lg border border-dashed text-gray-500">
            You have no upcoming meetings.
          </div>
        ) : (
          <div className="grid gap-4">
            {upcomingMeetings.map((meeting, i) => (
              <Card
                key={meeting.id}
                className={`p-4 flex flex-col md:flex-row items-start md:items-center justify-between hover:bg-gray-50 transition border-l-4 ${
                  i % 2 === 0 ? "border-l-blue-500" : "border-l-indigo-500"
                }`}
              >
                <div className="flex flex-col mb-4 md:mb-0">
                  <h3 className="font-semibold text-lg">
                    {meeting.event?.title || "Meeting"}
                  </h3>
                  <div className="flex items-center text-sm text-gray-500 mt-1">
                    <Clock size={14} className="mr-1.5" />
                    <span>
                      {formatDateTimeDisplay(meeting.dateTime, stats.timezone, {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}{" "}
                      -{" "}
                      {formatDateTimeDisplay(meeting.dateTime, stats.timezone, {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    with <span className="font-medium">{meeting.inviteeName}</span>{" "}
                    <span className="text-gray-400">({meeting.inviteeEmail})</span>
                  </p>
                </div>
                {meeting.meetLink && meeting.meetLink.startsWith("http") && (
                  <div className="flex gap-2">
                    <a href={meeting.meetLink} target="_blank" rel="noopener noreferrer">
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-blue-600 border-blue-200 hover:bg-blue-50"
                      >
                        <Video size={14} className="mr-2" /> Join Meeting
                      </Button>
                    </a>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
