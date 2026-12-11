"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { useAuth } from "@/components/auth-provider";

/** FA4: renders children only for signed-in users; others go to /login. */
export function RequireAuth({ children }: { children: ReactNode }) {
	const { status } = useAuth();
	const router = useRouter();

	useEffect(() => {
		if (status === "unauthenticated") router.replace("/login");
	}, [status, router]);

	return status === "authenticated" ? <>{children}</> : null;
}

/** Renders children only for signed-out users; signed-in users go to /events. */
export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
	const { status } = useAuth();
	const router = useRouter();

	useEffect(() => {
		if (status === "authenticated") router.replace("/events");
	}, [status, router]);

	return status === "unauthenticated" ? <>{children}</> : null;
}
