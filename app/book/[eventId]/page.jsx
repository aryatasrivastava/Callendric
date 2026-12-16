import Link from "next/link";
import { getEventDetails } from "@/actions/bookings";
import BookingClient from "@/components/booking-client";
import { Button } from "@/components/ui/button";

export default async function BookByIdPage({ params }) {
  const { eventId } = await params;
  const event = await getEventDetails(eventId);

  if (!event) {
    return (
      <div className="flex justify-center items-center min-h-[70vh] flex-col gap-4 px-4 text-center">
        <h1 className="text-2xl font-bold">Event not found</h1>
        <p className="text-gray-500">
          The event you are looking for does not exist or has been deleted.
        </p>
        <Link href="/">
          <Button variant="outline">Back to Home</Button>
        </Link>
      </div>
    );
  }

  return <BookingClient event={event} />;
}
