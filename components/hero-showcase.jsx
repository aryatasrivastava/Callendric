"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CalendarOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  MailCheck,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Video,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  {
    id: "scheduling",
    label: "Smart Scheduling",
    icon: CalendarClock,
    headline: "Share one link. Book without the back-and-forth.",
    description:
      "Create tailored 15, 30, or 60-minute event types with automatic timezone detection and atomic double-booking protection.",
    ctaLabel: "Create an event",
    ctaHref: "/events?create=true",
  },
  {
    id: "buffers",
    label: "Buffers & Rules",
    icon: SlidersHorizontal,
    headline: "Protect your focus time automatically.",
    description:
      "Set custom weekly hours, breathing buffers between calls, minimum notice windows, and one-off holiday overrides.",
    ctaLabel: "Configure availability",
    ctaHref: "/availability",
  },
  {
    id: "invites",
    label: "Instant Sync & Invites",
    icon: Video,
    headline: "Confirmed, synced, and ready to meet.",
    description:
      "Every booking generates a live meeting room, checks calendar conflicts, and sends .ics invites to both inboxes.",
    ctaLabel: "Explore meetings",
    ctaHref: "/meetings",
  },
];

function SmartSchedulingVisual() {
  const days = Array.from({ length: 21 }, (_, idx) => idx + 1);
  const availableDays = new Set([2, 3, 5, 8, 9, 10, 12, 15, 16, 17, 19]);

  return (
    <div className="relative w-full max-w-sm mx-auto">
      {/* Main Mini Calendar */}
      <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-4 sm:p-5 animate-in fade-in zoom-in-95 duration-300">
        <div className="flex items-center justify-between mb-4">
          <span className="h-6 w-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
            <ChevronLeft className="h-3.5 w-3.5" />
          </span>
          <span className="text-sm font-bold text-blue-950">Smart Slots</span>
          <span className="h-6 w-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold text-gray-400 mb-2">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center">
          {days.map((day) => {
            const isSelected = day === 10;
            const isAvailable = availableDays.has(day);
            return (
              <div
                key={day}
                className={cn(
                  "h-7 w-7 mx-auto rounded-full flex items-center justify-center text-xs font-medium transition-all",
                  isSelected
                    ? "bg-blue-600 text-white shadow-md scale-110 ring-4 ring-blue-100"
                    : isAvailable
                      ? "bg-blue-50 text-blue-700"
                      : "text-gray-300"
                )}
              >
                {day}
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Timezone Chip */}
      <div className="animate-float-slow absolute -top-3 -right-2 sm:-right-4 bg-white border border-blue-200 shadow-md rounded-xl px-3 py-1.5 flex items-center gap-1.5 text-xs font-semibold text-blue-900">
        <Globe className="h-3.5 w-3.5 text-blue-600" />
        <span>Auto Timezone</span>
      </div>

      {/* Floating Time Slot Pill */}
      <div className="animate-float-reverse absolute -bottom-3 -left-2 sm:-left-4 bg-blue-900 text-white shadow-lg rounded-xl px-3.5 py-2 flex items-center gap-2 text-xs font-semibold">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
        </span>
        <Clock className="h-3.5 w-3.5 text-blue-200" />
        <span>11:00 AM Reserved</span>
      </div>
    </div>
  );
}

function BuffersAndRulesVisual() {
  return (
    <div className="relative w-full max-w-sm mx-auto">
      <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-4 sm:p-5 space-y-3 animate-in fade-in zoom-in-95 duration-300">
        <div className="flex items-center justify-between pb-2 border-b border-gray-100">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-900">
            Daily Smart Guard
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">
            <ShieldCheck className="h-3 w-3" /> Active
          </span>
        </div>

        {/* Booked Meeting 1 */}
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-blue-50 border border-blue-100">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-1.5 rounded-full bg-blue-600" />
            <div>
              <p className="text-xs font-semibold text-blue-950">
                Product Discovery
              </p>
              <p className="text-[11px] text-gray-500">09:30 AM - 10:00 AM</p>
            </div>
          </div>
          <span className="text-[11px] font-medium text-blue-700">30m</span>
        </div>

        {/* Animated Protected Buffer */}
        <div className="flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/70 text-indigo-700 text-xs font-medium animate-pulse">
          <Clock className="h-3.5 w-3.5" />
          <span>15m Buffer Protected</span>
        </div>

        {/* Booked Meeting 2 */}
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-blue-50 border border-blue-100">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-1.5 rounded-full bg-indigo-600" />
            <div>
              <p className="text-xs font-semibold text-blue-950">
                Design Review
              </p>
              <p className="text-[11px] text-gray-500">10:15 AM - 10:45 AM</p>
            </div>
          </div>
          <span className="text-[11px] font-medium text-indigo-700">30m</span>
        </div>
      </div>

      {/* Floating Date Override Chip */}
      <div className="animate-float-slow absolute -bottom-3 -right-2 sm:-right-4 bg-white border border-amber-200 shadow-md rounded-xl px-3 py-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-800">
        <CalendarOff className="h-3.5 w-3.5 text-amber-600" />
        <span>Holiday Override Set</span>
      </div>
    </div>
  );
}

function InstantInvitesVisual() {
  return (
    <div className="relative w-full max-w-sm mx-auto">
      <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-5 space-y-4 animate-in fade-in zoom-in-95 duration-300">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-gray-900">
              Meeting Confirmed
            </p>
            <p className="text-xs text-gray-500">
              No conflicts found on calendar
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500 flex items-center gap-1.5">
              <Video className="h-3.5 w-3.5 text-blue-600" /> Meeting Room
            </span>
            <span className="font-semibold text-blue-700 flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              Ready
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" /> Calendar Event
            </span>
            <span className="font-medium text-gray-800">Synced</span>
          </div>
        </div>
      </div>

      {/* Floating Email + .ics Chip */}
      <div className="animate-float-reverse absolute -top-3 -right-2 sm:-right-4 bg-blue-600 text-white shadow-lg rounded-xl px-3.5 py-2 flex items-center gap-2 text-xs font-semibold">
        <MailCheck className="h-4 w-4 text-blue-100" />
        <span>.ics Invite Sent</span>
      </div>
    </div>
  );
}

const AUTO_SWITCH_MS = 5000;

export default function HeroShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);

  useEffect(() => {
    if (!isAutoPlaying) return;
    const timer = setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % TABS.length);
    }, AUTO_SWITCH_MS);
    return () => clearTimeout(timer);
  }, [activeIndex, isAutoPlaying]);

  const handleManualSelect = (index) => {
    setIsAutoPlaying(false);
    setActiveIndex(index);
  };

  const handlePrev = () => {
    setIsAutoPlaying(false);
    setActiveIndex((prev) => (prev - 1 + TABS.length) % TABS.length);
  };

  const handleNext = () => {
    setIsAutoPlaying(false);
    setActiveIndex((prev) => (prev + 1) % TABS.length);
  };

  const activeTab = TABS[activeIndex];
  const ActiveIcon = activeTab.icon;

  return (
    <section className="w-full max-w-5xl mx-auto mt-10">
      {/* Floating Icon Tabs Above Card */}
      <div
        className="flex items-center justify-center gap-2.5 mb-3 relative z-10"
        role="tablist"
        aria-label="Callendric core capabilities"
      >
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Previous feature"
          className="h-9 w-9 rounded-full flex items-center justify-center text-gray-400 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        {TABS.map((tab, idx) => {
          const Icon = tab.icon;
          const isActive = idx === activeIndex;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={tab.label}
              title={tab.label}
              onClick={() => handleManualSelect(idx)}
              className={cn(
                "relative h-12 w-12 rounded-2xl flex items-center justify-center transition-all duration-200 cursor-pointer",
                isActive
                  ? "bg-white border border-blue-200 shadow-md scale-105"
                  : "bg-blue-50/80 border border-transparent hover:bg-blue-100/80 text-blue-500"
              )}
            >
              {/* Radial loading ring while auto-switching (disappears once manually clicked) */}
              {isActive && isAutoPlaying && (
                <svg
                  key={`radial-${activeIndex}`}
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full pointer-events-none z-10"
                >
                  <rect
                    x="1.5"
                    y="1.5"
                    width="45"
                    height="45"
                    rx="14.5"
                    ry="14.5"
                    fill="none"
                    stroke="#dbeafe"
                    strokeWidth="2.5"
                  />
                  <rect
                    x="1.5"
                    y="1.5"
                    width="45"
                    height="45"
                    rx="14.5"
                    ry="14.5"
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    pathLength="100"
                    strokeDasharray="100"
                    className="animate-radial-progress"
                  />
                </svg>
              )}

              <span
                className={cn(
                  "h-8 w-8 rounded-lg flex items-center justify-center transition-colors",
                  isActive
                    ? "bg-blue-100 text-blue-700"
                    : "bg-transparent text-blue-500"
                )}
              >
                <Icon className="h-5 w-5" />
              </span>

              {/* Connector notch pointing down to the card */}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-2 left-1/2 -translate-x-1/2 h-3 w-3 rotate-45 bg-white border-r border-b border-blue-200"
                />
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={handleNext}
          aria-label="Next feature"
          className="h-9 w-9 rounded-full flex items-center justify-center text-gray-400 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Main Feature Card (clean neutral surface, no gradient wrapper) */}
      <div className="bg-slate-50/90 border border-slate-200/90 rounded-3xl shadow-xl p-6 sm:p-10 lg:p-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Side: Dynamic Content */}
          <div
            key={activeTab.id}
            className="lg:col-span-5 space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300"
          >
            <div className="inline-flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                <ActiveIcon className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-blue-950">
                {activeTab.label}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold text-blue-950 leading-tight tracking-tight">
              {activeTab.headline}
            </h2>

            <p className="text-gray-600 text-base leading-relaxed">
              {activeTab.description}
            </p>

            <div className="pt-1">
              <Link
                href={activeTab.ctaHref}
                className="group inline-flex items-center gap-2 text-sm font-semibold text-blue-900 border-b-2 border-blue-900/30 hover:border-blue-600 hover:text-blue-700 pb-1 transition-colors"
              >
                <span>{activeTab.ctaLabel}</span>
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>

          {/* Right Side: Animated Visual Panel */}
          <div className="lg:col-span-7">
            <div className="relative rounded-2xl bg-blue-100/70 border border-blue-200/60 p-6 sm:p-10 min-h-[290px] sm:min-h-[320px] flex items-center justify-center overflow-hidden">
              {/* Subtle geometric pill accents behind the visual */}
              <div
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-between px-3 opacity-35 pointer-events-none"
              >
                <div className="flex gap-3">
                  <span className="h-32 w-8 rounded-full bg-blue-200" />
                  <span className="h-32 w-8 rounded-full bg-blue-200" />
                </div>
                <div className="flex gap-3">
                  <span className="h-32 w-8 rounded-full bg-blue-200" />
                  <span className="h-32 w-8 rounded-full bg-blue-200" />
                </div>
              </div>

              <div className="relative z-10 w-full">
                {activeTab.id === "scheduling" && <SmartSchedulingVisual />}
                {activeTab.id === "buffers" && <BuffersAndRulesVisual />}
                {activeTab.id === "invites" && <InstantInvitesVisual />}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
