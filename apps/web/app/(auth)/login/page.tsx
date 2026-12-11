"use client";

import type { AuthResponse } from "@repo/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { apiFetch, invalidFields, notifyError } from "@/lib/api";
import { hasErrors, validateLogin, type FieldErrors } from "@/lib/validation";

type Field = "email" | "password";

export default function LoginPage() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [submitting, setSubmitting] = useState(false);

  const update = (field: Field) => (e: { target: { value: string } }) => {
    setValues((prev) => ({ ...prev, [field]: e.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const clientErrors = validateLogin(values);
    setErrors(clientErrors);
    if (hasErrors(clientErrors)) return;

    setSubmitting(true);
    try {
      const auth = await apiFetch<AuthResponse>("/api/auth/login", {
        method: "POST",
        body: values,
      });
      signIn(auth);
      router.replace("/events");
    } catch (err) {
      setErrors(
        Object.fromEntries(
          invalidFields(err).map((f) => [f, "This field is required"]),
        ),
      );
      notifyError(err, "Could not log in");
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Log in</CardTitle>
        <CardDescription>Sign in to book event tickets.</CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit} noValidate>
        <CardContent className="grid gap-4">
          <FormField
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={values.email}
            onChange={update("email")}
            error={errors.email}
          />
          <FormField
            id="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            value={values.password}
            onChange={update("password")}
            error={errors.password}
          />
        </CardContent>
        <CardFooter className="mt-4 flex flex-col gap-3">
          <SubmitButton
            className="w-full"
            pending={submitting}
            pendingLabel="Logging in…"
          >
            Log in
          </SubmitButton>
          <p className="text-sm text-muted-foreground">
            No account?{" "}
            <Link href="/register" className="underline underline-offset-4">
              Register
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
