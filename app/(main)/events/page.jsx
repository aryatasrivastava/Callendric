"use client";

import { useState, useEffect, Suspense, useCallback } from "react";
import CreateEventDrawer from "@/components/create-event";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  Check,
  Clock,
  ExternalLink,
  Link as LinkIcon,
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { getEvents, deleteEvent } from "@/actions/events";

function EventsPageContent() {
  const [events, setEvents] = useState([]);
  const [username, setUsername] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [editingEvent, setEditingEvent] = useState(null);

  const loadEvents = useCallback(async () => {
    try {
      setError("");
      const data = await getEvents();
      setEvents(data.events || []);
      setUsername(data.username || null);
    } catch (err) {
      console.error("Failed to load events:", err);
      setError(err.message || "Failed to load events.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const getEventPath = (event) => {
    if (username && event.slug) {
      return `/${username}/${event.slug}`;
    }
    return `/book/${event.id}`;
  };

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      await deleteEvent(id);
      setEvents((prev) => prev.filter((e) => e.id !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      console.error("Failed to delete event:", err);
      setError(err.message || "Failed to delete event");
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopyLink = (event) => {
    const link = `${window.location.origin}${getEventPath(event)}`;
    navigator.clipboard.writeText(link);
    setCopiedId(event.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (loading) {
    return (
      <div className="flex justify-center p-12 text-gray-500">
        <Loader2 className="animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            My Events
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Create, edit, and share booking links for your meeting types.
          </p>
        </div>
        <Link href="/events?create=true">
          <Button className="bg-blue-600 hover:bg-blue-700">
            + Create Event
          </Button>
        </Link>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {events.length === 0 && (
          <div className="col-span-full text-center py-12 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed">
            <p className="font-medium">No events created yet.</p>
            <p className="text-sm mt-1">
              Click &quot;Create Event&quot; to set up your first booking link.
            </p>
          </div>
        )}

        {events.map((event) => {
          const eventPath = getEventPath(event);
          const bookingsCount = event._count?.bookings ?? 0;

          return (
            <Card
              key={event.id}
              className="hover:shadow-lg transition-shadow border-t-4 border-t-blue-500 flex flex-col justify-between"
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-2xl">{event.title}</CardTitle>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setEditingEvent(event)}
                    title="Edit event"
                  >
                    <Pencil size={16} />
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500 mt-2">
                  <span className="inline-flex items-center gap-1 font-medium text-gray-700">
                    <Clock size={14} /> {event.duration} mins
                  </span>
                  <span className="text-gray-300">|</span>
                  <span>{event.isPrivate ? "Private" : "Public"}</span>
                  <span className="text-gray-300">|</span>
                  <span>{bookingsCount} scheduled</span>
                </div>
              </CardHeader>

              <CardContent>
                <p className="text-gray-600 line-clamp-2 text-sm">
                  {event.description || "No description provided."}
                </p>
                <p className="text-xs text-blue-600 font-mono mt-3 truncate">
                  {eventPath}
                </p>
              </CardContent>

              <CardFooter className="flex flex-col gap-3">
                <div className="flex justify-between w-full gap-3">
                  <Button
                    variant="outline"
                    className="flex-1 gap-2 border-blue-200 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                    onClick={() => handleCopyLink(event)}
                  >
                    {copiedId === event.id ? (
                      <>
                        <Check size={16} className="text-green-600" /> Copied!
                      </>
                    ) : (
                      <>
                        <LinkIcon size={16} /> Copy Link
                      </>
                    )}
                  </Button>

                  {confirmDeleteId === event.id ? (
                    <div className="flex flex-1 gap-2">
                      <Button
                        variant="destructive"
                        className="flex-1 bg-red-600 hover:bg-red-700"
                        disabled={deletingId === event.id}
                        onClick={() => handleDelete(event.id)}
                      >
                        {deletingId === event.id ? "Deleting..." : "Confirm"}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={deletingId === event.id}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="destructive"
                      className="flex-1 gap-2 bg-red-500 hover:bg-red-600 text-white"
                      onClick={() => setConfirmDeleteId(event.id)}
                    >
                      <Trash2 size={16} /> Delete
                    </Button>
                  )}
                </div>

                <Link href={eventPath} target="_blank" className="w-full">
                  <Button
                    variant="secondary"
                    className="w-full text-gray-700 gap-2"
                  >
                    <ExternalLink size={16} /> View Booking Page
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <CreateEventDrawer
        editingEvent={editingEvent}
        onCloseEdit={() => setEditingEvent(null)}
        onSaved={loadEvents}
      />
    </div>
  );
}

export default function EventsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center p-12">
          <Loader2 className="animate-spin text-blue-600" />
        </div>
      }
    >
      <EventsPageContent />
    </Suspense>
  );
}
