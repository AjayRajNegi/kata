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
import { ApiError, apiFetch, invalidFields, notifyError } from "@/lib/api";
import {
  hasErrors,
  validateRegister,
  type FieldErrors,
} from "@/lib/validation";

type Field = "name" | "email" | "password";

export default function RegisterPage() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [submitting, setSubmitting] = useState(false);

  const update = (field: Field) => (e: { target: { value: string } }) => {
    setValues((prev) => ({ ...prev, [field]: e.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const clientErrors = validateRegister(values);
    setErrors(clientErrors);
    if (hasErrors(clientErrors)) return;

    setSubmitting(true);
    try {
      const auth = await apiFetch<AuthResponse>("/api/auth/register", {
        method: "POST",
        body: values,
      });
      signIn(auth);
      router.replace("/events");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors({ email: "An account with this email already exists" });
      } else {
        setErrors(
          Object.fromEntries(
            invalidFields(err).map((f) => [f, "This field is required"]),
          ),
        );
      }
      notifyError(err, "Could not create your account");
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create an account</CardTitle>
        <CardDescription>Register to start booking tickets.</CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit} noValidate>
        <CardContent className="grid gap-4">
          <FormField
            id="name"
            label="Name"
            autoComplete="name"
            required
            value={values.name}
            onChange={update("name")}
            error={errors.name}
          />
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
            autoComplete="new-password"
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
            pendingLabel="Creating account…"
          >
            Register
          </SubmitButton>
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="underline underline-offset-4">
              Log in
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
