import Link from "next/link";
import type { ReactNode } from "react";
import { RequireAdmin } from "@/components/require-auth";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAdmin>
      <main className="mx-auto grid max-w-6xl gap-6 p-4 sm:p-8">
        <nav
          aria-label="Admin"
          className="flex flex-wrap items-center gap-4 text-sm"
        >
          <Link href="/admin" className="font-semibold">
            Admin
          </Link>
          <Link
            href="/admin/events/new"
            className="underline underline-offset-4"
          >
            Create event
          </Link>
          <Link href="/events" className="ml-auto underline underline-offset-4">
            Back to events
          </Link>
        </nav>
        {children}
      </main>
    </RequireAdmin>
  );
}
