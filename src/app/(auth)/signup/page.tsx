"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { createSupabaseBrowserClient } from "@/supabase/client";

const signupSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setNoticeMessage(null);

    const parsed = signupSchema.safeParse({
      email: email.trim(),
      password,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setErrorMessage(
        firstIssue ? firstIssue.message : "Enter a valid email and password.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      if (!data.session) {
        setNoticeMessage(
          "Account created. Check your inbox to confirm your email before signing in.",
        );
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setErrorMessage("Could not create your account right now. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <div className="border-b border-hairline pb-6">
        <p className="text-sm text-ink-muted">Sillage</p>
        <h1 className="mt-2 font-serif text-3xl font-normal tracking-tight text-ink">
          Create your shelf
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          I blind-bought two bottles that smell the same. This stops that.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
        <div>
          <label
            htmlFor="signup-email"
            className="block text-sm text-ink-secondary"
          >
            Email
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1.5 w-full border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink outline-none transition-colors focus:border-ink"
            placeholder="you@example.com"
          />
        </div>

        <div>
          <label
            htmlFor="signup-password"
            className="block text-sm text-ink-secondary"
          >
            Password
          </label>
          <input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1.5 w-full border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink outline-none transition-colors focus:border-ink"
            placeholder="At least 6 characters"
          />
        </div>

        {errorMessage ? (
          <p role="alert" className="text-sm text-negative">
            {errorMessage}
          </p>
        ) : null}

        {noticeMessage ? (
          <p role="status" className="text-sm text-positive">
            {noticeMessage}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="w-full cursor-pointer bg-accent px-4 py-2.5 text-sm text-surface transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="mt-8 border-t border-hairline pt-6 text-sm text-ink-secondary">
        Already have an account?{" "}
        <Link
          href="/login"
          className="text-ink underline underline-offset-4 hover:text-ink-secondary"
        >
          Sign in
        </Link>
      </p>
    </main>
  );
}
