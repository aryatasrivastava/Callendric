import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, ArrowRight, Globe, Video, Phone, MapPin } from "lucide-react";
import { getPublicProfileByUsername } from "@/actions/events";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

function formatLocationType(type) {
  switch (type) {
    case "phone":
      return { icon: Phone, label: "Phone Call" };
    case "in_person":
      return { icon: MapPin, label: "In Person" };
    case "custom":
      return { icon: Video, label: "Video Link" };
    default:
      return { icon: Video, label: "Google Meet / Video" };
  }
}

export default async function PublicProfilePage({ params }) {
  const { username } = await params;
  const profile = await getPublicProfileByUsername(username);

  if (!profile) {
    notFound();
  }

  const initials = (profile.name || profile.username || "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-[calc(100vh-80px)] bg-gray-50 py-12 px-4">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex flex-col items-center text-center space-y-3">
          <Avatar className="h-20 w-20 border-2 border-blue-200">
            <AvatarImage src={profile.imageUrl || ""} alt={profile.name || profile.username} />
            <AvatarFallback className="text-xl bg-blue-100 text-blue-700">
              {initials}
            </AvatarFallback>
          </Avatar>
          <h1 className="text-3xl font-bold text-gray-900">
            {profile.name || `@${profile.username}`}
          </h1>
          <p className="text-sm text-gray-500 flex items-center gap-1.5">
            <Globe size={14} /> {profile.timezone || "UTC"}
          </p>
          <p className="text-gray-600 max-w-md text-sm">
            Welcome to my scheduling page. Choose an event below to book a time slot.
          </p>
        </div>

        {profile.events.length === 0 ? (
          <Card className="p-10 text-center text-gray-500">
            No public events are currently available for booking.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {profile.events.map((event) => {
              const loc = formatLocationType(event.locationType);
              const LocIcon = loc.icon;
              const href = event.slug
                ? `/${profile.username}/${event.slug}`
                : `/book/${event.id}`;

              return (
                <Card
                  key={event.id}
                  className="hover:shadow-md transition border-t-4 border-t-blue-600 flex flex-col justify-between"
                >
                  <CardHeader>
                    <CardTitle className="text-xl">{event.title}</CardTitle>
                    <div className="flex items-center gap-3 text-sm text-gray-500 mt-1">
                      <span className="flex items-center gap-1">
                        <Clock size={14} /> {event.duration} mins
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <LocIcon size={14} /> {loc.label}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-gray-600 line-clamp-2">
                      {event.description || "Schedule a session."}
                    </p>
                  </CardContent>
                  <CardFooter>
                    <Link href={href} className="w-full">
                      <Button className="w-full bg-blue-600 hover:bg-blue-700 gap-2">
                        Book Time <ArrowRight size={16} />
                      </Button>
                    </Link>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
