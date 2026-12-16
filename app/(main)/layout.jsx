"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart, Calendar, Users, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { name: "Dashboard", href: "/dashboard", icon: BarChart },
  { name: "Events", href: "/events", icon: Calendar },
  { name: "Meetings", href: "/meetings", icon: Users },
  { name: "Availability", href: "/availability", icon: Clock },
];

export default function MainLayout({ children }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-[calc(100vh-81px)] bg-gray-50">
      {/* Desktop Sidebar */}
      <aside className="w-64 bg-white hidden md:block border-r overflow-y-auto shrink-0">
        <nav className="p-4 space-y-2">
          {navItems.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "bg-blue-100 text-blue-700"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                )}
              >
                <item.icon size={20} />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 pb-24 md:p-8">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t flex justify-around items-center py-2 px-1 md:hidden z-40 shadow-sm">
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
                isActive ? "text-blue-700" : "text-gray-500 hover:text-gray-900"
              )}
            >
              <item.icon size={18} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
