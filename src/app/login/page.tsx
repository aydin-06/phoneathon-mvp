"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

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
      <main className="mx-auto max-w-sm px-6 py-24 text-center">
        <h1 className="font-display text-2xl">Check your email</h1>
        <p className="mt-2 text-sm text-ink/60">
          We sent a login link to {email}. Click it to access your dashboard.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-sm px-6 py-24">
      <h1 className="font-display text-2xl">Log in</h1>
      <p className="mt-1 text-sm text-ink/60">
        Continue with Google, or use a login link sent to your email.
      </p>

      <div className="mt-6 space-y-2">
        <button
          onClick={() => handleOAuth("google")}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-black/10 bg-white px-4 py-2.5 text-sm font-medium hover:bg-black/5"
        >
          Continue with Google
        </button>
      </div>

      <div className="my-5 flex items-center gap-3 text-xs text-ink/40">
        <div className="h-px flex-1 bg-black/10" />
        or
        <div className="h-px flex-1 bg-black/10" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full rounded-md border border-black/10 px-3 py-2 text-sm"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          className="w-full rounded-md bg-court px-4 py-2.5 font-medium text-white"
        >
          Send login link
        </button>
      </form>
    </main>
  );
}
