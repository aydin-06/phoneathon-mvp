"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.56 2.68-3.87 2.68-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.84.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.98v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.95 10.7A5.4 5.4 0 0 1 3.66 9c0-.59.1-1.17.29-1.7V4.97H.98A9 9 0 0 0 0 9c0 1.45.35 2.83.98 4.03l2.97-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.51.46 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .98 4.97l2.97 2.33C4.66 5.17 6.65 3.58 9 3.58Z"
      />
    </svg>
  );
}

// `useSearchParams()` opts a route out of static prerendering unless the
// consumer sits under a Suspense boundary — without this wrapper
// `next build` fails on /login. See:
// https://nextjs.org/docs/messages/missing-suspense-with-csr-bailout
export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo") || "/dashboard";

  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const { error } = await supabaseBrowser.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?redirectTo=${encodeURIComponent(
          redirectTo
        )}`
      }
    });

    if (error) {
      setError(error.message);
    } else {
      setSent(true);
    }
  }

  // Apple sign-in is on the roadmap (needs an Apple Developer account) but
  // not wired yet — Google is the only OAuth provider for now.
  async function handleOAuth(provider: "google") {
    setError(null);
    const { error } = await supabaseBrowser.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?redirectTo=${encodeURIComponent(
          redirectTo
        )}`
      }
    });
    if (error) setError(error.message);
  }

  if (sent) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper px-6 py-16">
        <div className="w-full max-w-sm rounded-2xl border border-ink/10 bg-white px-8 py-12 text-center shadow-[0_1px_3px_rgba(23,36,28,0.06)]">
          <span className="h-2 w-2 rounded-full bg-ball ring-4 ring-ball/20" aria-hidden="true" />
          <h1 className="mt-5 font-display text-2xl font-medium text-ink">Check your email</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink/70">
            We sent a login link to <span className="font-medium text-ink">{email}</span>. Click
            it to continue.
          </p>
          <Link
            href="/"
            className="mt-8 inline-block text-sm font-medium text-court underline decoration-court/30 underline-offset-4 hover:decoration-court"
          >
            &larr; Back to Phoneathon
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-6 py-16">
      <div className="w-full max-w-sm rounded-2xl border border-ink/10 bg-white px-8 py-10 shadow-[0_1px_3px_rgba(23,36,28,0.06)]">
        <p className="font-mono text-xs uppercase tracking-widest text-court">Team Phoneathon</p>
        <h1 className="mt-3 font-display text-2xl font-medium text-ink">Log in</h1>
        <p className="mt-1.5 text-sm text-ink/70">
          Continue with Google, or send yourself a login link.
        </p>

        <button
          onClick={() => handleOAuth("google")}
          className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-md border border-ink/10 bg-white px-4 py-2.5 text-sm font-medium text-ink shadow-[0_1px_2px_rgba(23,36,28,0.04)] transition-[background-color,box-shadow] hover:bg-black/[0.03] hover:shadow-[0_1px_3px_rgba(23,36,28,0.08)]"
        >
          <GoogleMark />
          Continue with Google
        </button>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-ink/10" />
          <span className="font-mono text-[10px] uppercase tracking-widest text-ink/70">or</span>
          <div className="h-px flex-1 bg-ink/10" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-md border border-ink/10 px-3 py-2.5 text-sm text-ink placeholder:text-ink/40 transition-[border-color,box-shadow] focus:border-court focus:outline-none focus:ring-2 focus:ring-court/20"
          />
          {error && (
            <p role="alert" className="text-sm text-clay">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="w-full rounded-md bg-court px-4 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(23,36,28,0.15)] transition-[background-color,box-shadow,translate] hover:bg-court/90 hover:shadow-[0_4px_12px_rgba(23,36,28,0.18)] active:translate-y-px"
          >
            Send login link
          </button>
        </form>

        <p className="mt-8 text-center">
          <Link
            href="/"
            className="text-sm font-medium text-ink/70 underline decoration-ink/20 underline-offset-4 hover:text-ink hover:decoration-ink/40"
          >
            &larr; Back to Phoneathon
          </Link>
        </p>
      </div>
    </main>
  );
}
