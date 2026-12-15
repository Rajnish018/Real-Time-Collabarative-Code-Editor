"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/authcontext";

import {
  Code2,
  ArrowRight,
  ShieldCheck,
  History,
  Users,
  Eye,
  EyeOff,
  Sparkles,
  Terminal,
  Zap,
  CheckCircle2,
  LockKeyhole,
  Loader2,
} from "lucide-react";

import ThemePaletteControl from "@/components/ThemePaletteControl";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState("");
  const [error, setError] = useState("");

  const router = useRouter();

  const {
    user,
    authReady,
    loginWithEmail,
    signInWithGoogle,
    signInWithGithub,
  } = useAuth();

  useEffect(() => {
    if (authReady && user) {
      router.replace("/dashboard");
    }
  }, [authReady, user, router]);

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      await loginWithEmail(email, password);
      router.replace("/dashboard");
    } catch (err) {
      setError(err?.message || "Failed to sign in. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setOauthLoading("google");
    setError("");

    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err?.message || "Failed to sign in with Google.");
      setOauthLoading("");
    }
  };

  const handleGithubSignIn = async () => {
    setOauthLoading("github");
    setError("");

    try {
      await signInWithGithub();
    } catch (err) {
      setError(err?.message || "Failed to sign in with GitHub.");
      setOauthLoading("");
    }
  };

  const features = [
    {
      icon: Users,
      title: "Real-time collaboration",
      description:
        "Code together, share live cursors, and discuss changes in real time.",
    },
    {
      icon: History,
      title: "Instant version history",
      description:
        "Save snapshots and restore previous code revisions whenever needed.",
    },
    {
      icon: ShieldCheck,
      title: "Secure workspaces",
      description:
        "Control room access, manage sessions, and protect collaborative work.",
    },
  ];

  const isFormDisabled =
    isLoading || !authReady || Boolean(oauthLoading) || Boolean(user);

  return (
    <main className="relative min-h-screen h-auto overflow-visible workspace-ambient-bg text-slate-900 dark:text-slate-100 selection:bg-accent/20 selection:text-accent-text">
      <style>{`
        @keyframes terminalLineIn {
          0% { opacity: 0; transform: translateY(6px); filter: blur(2px); }
          100% { opacity: 1; transform: translateY(0); filter: blur(0); }
        }
        @keyframes terminalCursor {
          0%, 48% { opacity: 1; }
          49%, 100% { opacity: 0; }
        }
        .terminal-line { opacity: 0; animation: terminalLineIn 600ms ease-out forwards; }
        .terminal-line-1 { animation-delay: 200ms; }
        .terminal-line-2 { animation-delay: 500ms; }
        .terminal-line-3 { animation-delay: 800ms; }
        .terminal-line-4 { animation-delay: 1100ms; }
        .terminal-line-5 { animation-delay: 1400ms; }
        .terminal-line-6 { animation-delay: 1700ms; }
        .terminal-cursor { animation: terminalCursor 1s steps(1) infinite; }
        @media (prefers-reduced-motion: reduce) {
          .terminal-line { opacity: 1; animation: none; transform: none; filter: none; }
          .terminal-cursor { animation: none; opacity: 1; }
        }
      `}</style>

      {/* Subtle architectural grid background across entire viewport */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:28px_28px]"
      />

      {/* Ambient glow orbs across the unified canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 -left-32 z-0 h-96 w-96 rounded-full bg-accent/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-10 right-1/4 z-0 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl"
      />

      {/* Top-right floating theme control */}
      <div className="fixed top-5 right-5 sm:top-7 sm:right-8 z-40">
        <ThemePaletteControl />
      </div>

      <div className="relative z-10 min-h-screen h-auto overflow-visible grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] xl:grid-cols-[1.1fr_0.9fr] 2xl:grid-cols-[1.12fr_0.88fr]">
        {/* LEFT: BRANDING AND PRODUCT EXPERIENCE (No split line or separate background) */}
        <section className="relative flex flex-col justify-between px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12 xl:px-20">
          {/* Top Brand Header */}
          <header className="relative z-10 flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-white shadow-md shadow-accent/25">
              <Code2 size={21} />
            </div>
            <div>
              <span className="block text-lg font-bold tracking-tight text-slate-950 dark:text-white leading-none">
                CodeCollab
              </span>
              <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
                Developer Workspace
              </span>
            </div>
          </header>

          {/* Center Content Stack */}
          <div className="relative z-10 my-12 lg:my-auto max-w-[540px] space-y-8">
            {/* Hero Badge & Title */}
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3.5 py-1.5 mb-5 mt-5 backdrop-blur-sm">
                <Sparkles size={13} className="text-accent-text" />
                <span className="text-xs font-semibold tracking-wide text-accent-text">
                  Built for modern engineering teams
                </span>
              </div>

              <h1
                className="text-4xl sm:text-5xl xl:text-[54px] font-bold leading-[1.1] tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: "balance" }}
              >
                Your code. Your team.{" "}
                <span className="text-accent-text block sm:inline">
                  One workspace.
                </span>
              </h1>

              <p className="mt-4 text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-300">
                Create instant rooms, write code together, and ship faster in a
                collaborative environment engineered for focus.
              </p>
            </div>

            {/* Code Preview Window */}
            <div className="hidden sm:block overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 shadow-xl shadow-slate-900/5 dark:shadow-black/30 backdrop-blur-md">
              {/* Editor Header */}
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/60">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/90" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/90" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/90" />
                </div>

                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <Terminal size={13} className="text-slate-400" />
                  <span>collaborative.tsx</span>
                </div>

                <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Synced
                </span>
              </div>

              {/* Editor Code Content */}
              <div className="p-4 sm:p-5 font-mono text-xs sm:text-[13px] leading-6 space-y-0.5 select-none">
                <p className="terminal-line terminal-line-1 text-slate-700 dark:text-slate-200">
                  <span className="text-purple-600 dark:text-purple-400 font-semibold">
                    import
                  </span>{" "}
                  React{" "}
                  <span className="text-purple-600 dark:text-purple-400">
                    from
                  </span>{" "}
                  <span className="text-emerald-600 dark:text-emerald-400">
                    &quot;react&quot;
                  </span>
                  ;
                </p>

                <p className="terminal-line terminal-line-2 pt-2 text-purple-600 dark:text-purple-400 font-semibold">
                  export default function{" "}
                  <span className="text-blue-600 dark:text-blue-400 font-normal">
                    CollaborativeWorkspace() {"{"}
                  </span>
                </p>

                <p className="terminal-line terminal-line-3 pl-5 text-slate-700 dark:text-slate-200">
                  const team ={" "}
                  <span className="text-amber-600 dark:text-amber-300">
                    &quot;Together&quot;
                  </span>
                  ;
                </p>

                <p className="terminal-line terminal-line-4 pl-5 text-slate-700 dark:text-slate-200">
                  const liveSync ={" "}
                  <span className="text-amber-600 dark:text-amber-300">
                    true
                  </span>
                  ;
                </p>

                <p className="terminal-line terminal-line-5 pl-5 text-purple-600 dark:text-purple-400">
                  return{" "}
                  <span className="text-emerald-600 dark:text-emerald-400">
                    &lt;Workspace mode=&quot;realtime&quot; /&gt;
                  </span>
                  ;
                </p>

                <p className="terminal-line terminal-line-6 text-blue-600 dark:text-blue-400">
                  {"}"}
                  <span className="terminal-cursor ml-1 inline-block h-3.5 w-1.5 translate-y-0.5 bg-accent" />
                </p>
              </div>

              {/* Editor Footer */}
              <div className="flex items-center justify-between px-4 py-2 border-t border-slate-200/70 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Zap size={12} className="text-accent-text" />
                  Low-latency CRDT engine
                </span>
                <span>TypeScript JSX</span>
              </div>
            </div>

            {/* Feature List */}
            <div className="grid gap-6 pt-4 sm:gap-7">
              {features.map((feature, index) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={index}
                    className="group flex items-center gap-5"
                  >
                    {/* Feature Icon */}
                    <div
                      className="
                        flex h-14 w-14 shrink-0
                        items-center justify-center
                        rounded-2xl
                        border border-accent/20
                        bg-accent/10
                        text-accent-text
                        shadow-sm shadow-accent/10
                        transition-all duration-300
                        group-hover:bg-accent/20
                        group-hover:border-accent/40
                        group-hover:scale-105
                      "
                    >
                      <Icon size={27} strokeWidth={1.8} />
                    </div>

                    {/* Feature Text */}
                    <div className="min-w-0 flex-1">
                      <h3
                        className="
                          text-base sm:text-lg
                          font-bold
                          leading-snug
                          tracking-tight
                          text-slate-900 dark:text-slate-100
                        "
                      >
                        {feature.title}
                      </h3>

                      <p
                        className="
                          mt-1.5
                          text-sm sm:text-[15px]
                          leading-relaxed
                          text-slate-600 dark:text-slate-400
                          max-w-[460px]
                        "
                      >
                        {feature.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <footer className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-6 text-xs text-slate-500 dark:text-slate-400">
            <span>© {new Date().getFullYear()} CodeCollab Inc.</span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-500" />
              All systems operational
            </span>
          </footer>
        </section>

        {/* RIGHT: AUTHENTICATION */}
        <section className="!static relative h-auto min-h-screen overflow-visible flex flex-col items-center justify-start px-5 pt-20 pb-12 sm:px-10 sm:pt-24 lg:px-10 lg:pt-24 xl:px-12 2xl:px-16">
          <div className="!static relative w-full max-w-[480px]">
            {/* Mobile Security Pill */}
            <div className="lg:hidden mb-6 inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 px-3 py-1 text-accent-text">
              <LockKeyhole size={14} />
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Secure authentication
              </span>
            </div>

            {/* Heading */}
            <div className="mb-8">
              <p className="text-xs font-bold uppercase tracking-widest text-accent-text mb-2">
                Welcome back
              </p>
              <h2 className="text-3xl sm:text-[34px] font-bold tracking-tight leading-tight text-slate-950 dark:text-white">
                Sign in to CodeCollab
              </h2>
              <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-slate-500 dark:text-slate-400">
                Enter your credentials to access your rooms and projects.
              </p>
            </div>

            {/* Unified Glass Card */}
            <div className="!static glass-panel rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-6 sm:p-8 lg:p-9 shadow-xl shadow-slate-900/5 dark:shadow-black/30 backdrop-blur-md">
              {/* Error Banner */}
              {error && (
                <div
                  role="alert"
                  className="mb-6 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/90 dark:bg-red-950/50 px-4 py-3 text-sm text-red-700 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              {/* Email & Password Form */}
              <form onSubmit={handleEmailLogin} className="space-y-5">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-medium mb-2 text-slate-700 dark:text-slate-300"
                  >
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950/70 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-all"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => router.push("/auth/forgot-password")}
                      className="text-xs font-medium cursor-pointer text-accent-text hover:underline focus:outline-none"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-12 pl-4 pr-11 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950/70 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      className="absolute right-0 top-0 cursor-pointer h-12 px-3.5 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isFormDisabled}
                  className="group w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent-hover text-white text-sm font-semibold shadow-md shadow-accent/20 transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                >
                  {isLoading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Signing in...
                    </>
                  ) : !authReady ? (
                    "Checking session..."
                  ) : (
                    <>
                      Sign in to workspace
                      <ArrowRight
                        size={16}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </>
                  )}
                </button>
              </form>

              {/* Divider */}
              <div className="relative flex items-center my-6">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Or continue with
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              </div>

              {/* OAuth Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isFormDisabled}
                  className="h-11 flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950/60 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-sm font-semibold text-slate-800 dark:text-slate-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {oauthLoading === "google" ? (
                    <Loader2 size={17} className="animate-spin text-slate-500" />
                  ) : (
                    <svg
                      viewBox="0 0 24 24"
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    >
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                  )}
                  <span>{oauthLoading === "google" ? "Connecting..." : "Google"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleGithubSignIn}
                  disabled={isFormDisabled}
                  className="h-11 flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950/60 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-sm font-semibold text-slate-800 dark:text-slate-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {oauthLoading === "github" ? (
                    <Loader2 size={17} className="animate-spin text-slate-500" />
                  ) : (
                    <svg
                      className="w-4 h-4 shrink-0"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        clipRule="evenodd"
                        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                      />
                    </svg>
                  )}
                  <span>{oauthLoading === "github" ? "Connecting..." : "GitHub"}</span>
                </button>
              </div>

              {/* Signup Footer */}
              <div className="mt-6 pt-5 border-t border-slate-200/80 dark:border-slate-800 text-center text-sm">
                <span className="text-slate-500 dark:text-slate-400">
                  New to CodeCollab?
                </span>
                <button
                  type="button"
                  onClick={() => router.push("/auth/signup")}
                  className="ml-1.5 font-semibold text-accent-text hover:underline"
                >
                  Create account
                </button>
              </div>
            </div>

            {/* Bottom Security Note */}
            <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck size={15} className="text-emerald-500" />
              <span>End-to-end encrypted workspace sessions</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}