"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase/client";
import { useToast } from "../../components/ToastProvider";
import { Button } from "../../components/ui/Button";

const headingFont = "font-[family-name:var(--font-heading)]";

export default function SignupPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();

    if (password !== confirmPassword) {
      showToast("Passwords do not match.", "error");
      return;
    }

    if (!agreed) {
      showToast("Please tick the box to agree to the Terms and Privacy Policy.", "error");
      return;
    }

    if (password.length < 6) {
      showToast("Password must be at least 6 characters.", "error");
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        // Keep a record of when this person accepted the terms.
        data: { accepted_terms_at: new Date().toISOString() },
      },
    });

    if (error) {
      setLoading(false);
      showToast(error.message, "error");
      return;
    }

    if (!data.user) {
      setLoading(false);
      showToast("Account could not be created.", "error");
      return;
    }

    setLoading(false);

    if (data.session) {
      // Email confirmation is off, so signUp() already returned an
      // active session - no need to send them to login. A hard
      // navigation (not router.push) so the request definitely
      // carries the freshly-set auth cookie past the middleware
      // check on /complete-profile.
      window.location.href = "/complete-profile";
      return;
    }

    showToast(
      "Account created! Please check your email to verify your account.",
      "success"
    );

    router.push("/login");
  }

  return (
    <main className="flex min-h-[calc(100vh-73px)] items-center justify-center bg-cream px-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-cream-card p-8">

        <p className="mb-2 text-center text-[11px] font-medium uppercase tracking-[0.3em] text-brand-600">
          JOIN QALAM
        </p>

        <h1 className={`${headingFont} text-center text-3xl font-semibold text-brand-900`}>
          Create an Account
        </h1>

        <p className="mt-3 text-center text-sm leading-6 text-ink-600">
          Create your account and become part of the Qalam writing community.
        </p>

        <form onSubmit={handleSignup} className="mt-8 space-y-5">

          {/* EMAIL */}
          <div>
            <label htmlFor="signup-email" className="mb-2 block text-sm font-medium text-ink-900">
              Email
            </label>

            <input
              id="signup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="w-full rounded-lg border border-border bg-white px-4 py-3 text-ink-900 outline-none focus:border-brand-900 focus-visible:ring-2 focus-visible:ring-brand-900/30"
            />
          </div>

          {/* PASSWORD */}
          <div>
            <label htmlFor="signup-password" className="mb-2 block text-sm font-medium text-ink-900">
              Password
            </label>

            <input
              id="signup-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="w-full rounded-lg border border-border bg-white px-4 py-3 text-ink-900 outline-none focus:border-brand-900 focus-visible:ring-2 focus-visible:ring-brand-900/30"
            />
          </div>

          {/* CONFIRM PASSWORD */}
          <div>
            <label htmlFor="signup-confirm" className="mb-2 block text-sm font-medium text-ink-900">
              Confirm Password
            </label>

            <input
              id="signup-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="w-full rounded-lg border border-border bg-white px-4 py-3 text-ink-900 outline-none focus:border-brand-900 focus-visible:ring-2 focus-visible:ring-brand-900/30"
            />
          </div>

          {/* CONSENT */}
          <div className="flex items-start gap-3">
            <input
              id="signup-agree"
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              required
              className="mt-1 h-4 w-4 shrink-0 rounded border-border accent-[#053400] focus-visible:ring-2 focus-visible:ring-brand-900/30"
            />
            <label htmlFor="signup-agree" className="text-sm leading-6 text-ink-600">
              I&apos;m at least 16 and I agree to the{" "}
              <Link href="/terms" target="_blank" className="font-medium text-brand-900 underline">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" target="_blank" className="font-medium text-brand-900 underline">
                Privacy Policy
              </Link>
              .
            </label>
          </div>

          <Button type="submit" shape="block" disabled={loading} className="w-full">
            {loading ? "Creating Account..." : "Create Account"}
          </Button>

        </form>

        <div className="mt-8 border-t border-border pt-6 text-center">

          <p className="text-sm text-ink-400">
            Already have an account?
          </p>

          <Link
            href="/login"
            className="mt-2 inline-block text-sm font-medium text-brand-900 hover:underline"
          >
            Sign in →
          </Link>

        </div>

      </div>
    </main>
  );
}
