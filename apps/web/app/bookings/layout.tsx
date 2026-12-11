import type { ReactNode } from "react";
import { RequireAuth } from "@/components/require-auth";

export default function BookingsLayout({ children }: { children: ReactNode }) {
  return <RequireAuth>{children}</RequireAuth>;
}
