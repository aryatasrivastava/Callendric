import React from "react";
import { SignedIn, SignedOut, SignInButton } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";
import { Button } from "./ui/button";
import { LayoutDashboard, PenBox } from "lucide-react";
import UserMenu from "./ui/user-menu";

const Header = () => {
  return (
    <nav className="mx-auto py-2 px-4 flex justify-between items-center shadow-md border-b bg-white">
      <Link href="/" className="flex items-center">
        <Image
          src="/logo.jpg"
          width={150}
          height={60}
          alt="Callendric Logo"
          className="h-14 w-auto"
          priority
        />
      </Link>

      <div className="flex items-center gap-3">
        <SignedIn>
          <Link href="/dashboard">
            <Button variant="ghost" className="flex items-center gap-2 text-gray-700">
              <LayoutDashboard size={18} />
              <span className="hidden sm:inline">Dashboard</span>
            </Button>
          </Link>
        </SignedIn>

        <Link href="/events?create=true">
          <Button variant="default" className="bg-blue-600 hover:bg-blue-700 flex items-center gap-2">
            <PenBox size={18} />
            <span className="hidden sm:inline">Create Event</span>
          </Button>
        </Link>

        <SignedOut>
          <SignInButton forceRedirectUrl="/dashboard">
            <Button variant="outline">Login</Button>
          </SignInButton>
        </SignedOut>
        <SignedIn>
          <UserMenu />
        </SignedIn>
      </div>
    </nav>
  );
};

export default Header;
