import { notFound } from "next/navigation";
import { getEventByUsernameAndSlug } from "@/actions/bookings";
import BookingClient from "@/components/booking-client";

export default async function UsernameSlugBookingPage({ params }) {
  const { username, slug } = await params;
  const event = await getEventByUsernameAndSlug(username, slug);

  if (!event) {
    notFound();
  }

  return <BookingClient event={event} />;
}
