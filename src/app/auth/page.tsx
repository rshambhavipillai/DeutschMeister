import Link from "next/link";
import { signIn, signInWithGoogle, signUp } from "@/app/actions/auth";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const instant = false;

type AuthPageProps = {
  searchParams: Promise<{ error?: string; message?: string; next?: string }>;
};

export default async function AuthPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const isConfigured = isSupabaseConfigured();

  return (
    <main className="auth-page">
      <Link className="brand" href="/">
        <span className="brand-mark">D</span> DeutschMeister
      </Link>
      <section className="auth-card">
        <span className="eyebrow">YOUR GERMAN JOURNEY STARTS HERE</span>
        <h1>Make yourself at home in German.</h1>
        <p className="muted">
          Create an account to save your progress and build a learning plan
          around your goals.
        </p>
        {!isConfigured ? (
          <p className="notice notice-error" role="status">
            Authentication is not connected yet. Add the Supabase URL and
            anonymous key to <code>.env.local</code>, then reload.
          </p>
        ) : null}
        {params.error ? (
          <p className="notice notice-error" role="alert">
            {params.error}
          </p>
        ) : null}
        {params.message ? (
          <p className="notice notice-success" role="status">
            {params.message}
          </p>
        ) : null}
        <form className="auth-form">
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            minLength={8}
            placeholder="At least 8 characters"
            required
          />
          <div className="auth-actions">
            <button className="button button-primary" formAction={signIn} disabled={!isConfigured}>
              Sign in
            </button>
            <button className="button button-secondary" formAction={signUp} disabled={!isConfigured}>
              Create account
            </button>
          </div>
        </form>
        <div className="auth-divider"><span>OR</span></div>
        <form action={signInWithGoogle}>
          <button className="button button-secondary google-button" type="submit" disabled={!isConfigured}>
            <span className="google-mark" aria-hidden="true">G</span>
            Continue with Google
          </button>
        </form>
        <p className="auth-footnote">
          By continuing, you agree to use your learning account responsibly.
          Your progress belongs to you.
        </p>
      </section>
    </main>
  );
}
