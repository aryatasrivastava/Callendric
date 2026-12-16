"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerFooter,
  DrawerClose,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createEvent, updateEvent } from "@/actions/events";

const eventSchema = z.object({
  title: z.string().trim().min(1, "Event name is required").max(100),
  slug: z.string().trim().max(80).optional(),
  description: z.string().max(1000).optional(),
  duration: z.coerce
    .number()
    .int()
    .min(5, "Minimum 5 minutes")
    .max(480, "Maximum 480 minutes"),
  locationType: z.enum(["google_meet", "in_person", "phone", "custom"]),
  locationValue: z.string().max(300).optional(),
  isPrivate: z.boolean().default(false),
});

export default function CreateEventDrawer({
  editingEvent = null,
  onCloseEdit,
  onSaved,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const searchParams = useSearchParams();
  const router = useRouter();

  const isEditMode = Boolean(editingEvent);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    reset,
  } = useForm({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      title: "",
      slug: "",
      description: "",
      duration: 30,
      locationType: "google_meet",
      locationValue: "",
      isPrivate: false,
    },
  });

  const locationType = watch("locationType");

  useEffect(() => {
    if (editingEvent) {
      setSubmitError("");
      reset({
        title: editingEvent.title || "",
        slug: editingEvent.slug || "",
        description: editingEvent.description || "",
        duration: editingEvent.duration || 30,
        locationType: editingEvent.locationType || "google_meet",
        locationValue: editingEvent.locationValue || "",
        isPrivate: Boolean(editingEvent.isPrivate),
      });
      setIsOpen(true);
      return;
    }

    const create = searchParams.get("create");
    if (create === "true") {
      setSubmitError("");
      reset({
        title: "",
        slug: "",
        description: "",
        duration: 30,
        locationType: "google_meet",
        locationValue: "",
        isPrivate: false,
      });
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  }, [searchParams, editingEvent, reset]);

  const handleOpenChange = (open) => {
    setIsOpen(open);
    if (!open) {
      setSubmitError("");
      if (isEditMode && onCloseEdit) {
        onCloseEdit();
      } else if (searchParams.get("create") === "true") {
        router.replace("/events");
      }
      reset();
    }
  };

  const onSubmit = async (data) => {
    setLoading(true);
    setSubmitError("");
    try {
      if (isEditMode) {
        await updateEvent(editingEvent.id, data);
      } else {
        await createEvent(data);
      }
      if (onSaved) {
        await onSaved();
      }
      handleOpenChange(false);
    } catch (err) {
      console.error("Failed to save event:", err);
      setSubmitError(err.message || "Failed to save event");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Drawer open={isOpen} onOpenChange={handleOpenChange}>
      <DrawerContent>
        <div className="mx-auto w-full max-w-lg max-h-[85vh] overflow-y-auto">
          <DrawerHeader>
            <DrawerTitle>
              {isEditMode ? "Edit Event" : "Create New Event"}
            </DrawerTitle>
            <DrawerDescription>
              {isEditMode
                ? "Update the configuration for this event type."
                : "Set up the details for your new event type."}
            </DrawerDescription>
          </DrawerHeader>
          <div className="p-4 pb-6">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {submitError && (
                <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-sm">
                  {submitError}
                </div>
              )}

              <div>
                <Label htmlFor="title">Event Name</Label>
                <Input
                  id="title"
                  placeholder="e.g., 30 Min Discovery Call"
                  disabled={loading}
                  {...register("title")}
                />
                {errors.title && (
                  <p className="text-red-500 text-sm mt-1">
                    {errors.title.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="slug">URL Slug (Optional)</Label>
                <Input
                  id="slug"
                  placeholder="e.g., discovery-call (auto-generated if blank)"
                  disabled={loading}
                  {...register("slug")}
                />
              </div>

              <div>
                <Label htmlFor="description">Description (Optional)</Label>
                <Textarea
                  id="description"
                  placeholder="Agenda or details for invitees..."
                  disabled={loading}
                  {...register("description")}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="duration">Duration (minutes)</Label>
                  <Input
                    id="duration"
                    type="number"
                    min={5}
                    max={480}
                    disabled={loading}
                    {...register("duration")}
                  />
                  {errors.duration && (
                    <p className="text-red-500 text-sm mt-1">
                      {errors.duration.message}
                    </p>
                  )}
                </div>

                <div>
                  <Label>Location / Meeting Type</Label>
                  <Select
                    value={locationType}
                    onValueChange={(val) => setValue("locationType", val)}
                    disabled={loading}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select location" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="google_meet">
                        Video Call (Google Meet / Room)
                      </SelectItem>
                      <SelectItem value="custom">Custom Video URL</SelectItem>
                      <SelectItem value="phone">Phone Call</SelectItem>
                      <SelectItem value="in_person">In Person</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {locationType !== "google_meet" && (
                <div>
                  <Label htmlFor="locationValue">
                    {locationType === "custom"
                      ? "Meeting URL"
                      : locationType === "phone"
                        ? "Phone Number / Instructions"
                        : "Address / Venue"}
                  </Label>
                  <Input
                    id="locationValue"
                    placeholder={
                      locationType === "custom"
                        ? "https://zoom.us/j/..."
                        : locationType === "phone"
                          ? "+1 555 010 2030"
                          : "123 Main St, Suite 4B"
                    }
                    disabled={loading}
                    {...register("locationValue")}
                  />
                </div>
              )}

              <div className="flex items-center space-x-2 pt-2">
                <Checkbox
                  id="isPrivate"
                  disabled={loading}
                  onCheckedChange={(checked) =>
                    setValue("isPrivate", Boolean(checked))
                  }
                  checked={Boolean(watch("isPrivate"))}
                />
                <Label htmlFor="isPrivate" className="cursor-pointer">
                  Private Event (hide from your public profile page)
                </Label>
              </div>

              <DrawerFooter className="px-0">
                <Button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700"
                  disabled={loading}
                >
                  {loading
                    ? isEditMode
                      ? "Saving..."
                      : "Creating..."
                    : isEditMode
                      ? "Save Changes"
                      : "Create Event"}
                </Button>
                <DrawerClose asChild>
                  <Button type="button" variant="outline" disabled={loading}>
                    Cancel
                  </Button>
                </DrawerClose>
              </DrawerFooter>
            </form>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
