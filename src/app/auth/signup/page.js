"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../../context/authcontext.js";
import { Code2, ArrowRight, Eye, EyeOff, Users, Zap, ShieldCheck, Play, Terminal, Sparkles, CheckCircle2 } from "lucide-react";
import ThemePaletteControl from "../../../components/ThemePaletteControl";

export default function SignupPage() {
  const {
    user,
    authReady,
    signupWithEmail,
    signInWithGoogle,
    signInWithGithub,
  } = useAuth();
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreeToTerms, setAgreeToTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState("");
  const [error, setError] = useState("");
  const [showcaseTab, setShowcaseTab] = useState("editor");
  const [activeFeature, setActiveFeature] = useState("realtime");

  const showcaseContent = {
    editor: {
      file: "src/room.tsx",
      lines: [
        "const room = createRoom({",
        "  name: 'Team workspace',",
        "  sync: 'realtime',",
        "  presence: true,",
        "});",
        "",
        "room.join({ role: 'developer' });",
      ],
      status: "All changes saved",
    },
    preview: {
      file: "team-preview.live",
      lines: [
        "● Alex is editing App.tsx",
        "● Priya joined the room",
        "● 3 collaborators online",
        "",
        "Shared workspace is ready.",
        "Changes sync as you type.",
      ],
      status: "3 members online",
    },
  };

  const featureDetails = {
    realtime: { title: "Real-time collaboration", description: "Work together in one shared coding room. Updates appear for everyone without refreshing.", icon: Users },
    fast: { title: "A focused workspace", description: "Keep your team, code and conversations connected in one simple place.", icon: Zap },
    secure: { title: "Your workspace, protected", description: "Sign in to keep your rooms and profile connected to your account.", icon: ShieldCheck },
  };
  const ActiveFeatureIcon = featureDetails[activeFeature].icon;

  useEffect(() => {
    if (authReady && user) {
      router.replace("/dashboard");
    }
  }, [authReady, user, router]);

  const handleEmailSignup = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!agreeToTerms) {
      setError("Please agree to the terms and conditions.");
      return;
    }
    setIsLoading(true);
    try {
      await signupWithEmail({
        firstName,
        lastName,
        email,
        password,
        confirmPassword,
        agreeToTerms,
      });
      router.replace("/dashboard");
    } catch (err) {
      setError(err?.message || "Account setup failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setOauthLoading("google");
    setError("");
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err?.message || "Google sign-up failed.");
      setOauthLoading("");
    }
  };

  const handleGithubSignUp = async () => {
    setOauthLoading("github");
    setError("");
    try {
      await signInWithGithub();
    } catch (err) {
      setError(err?.message || "GitHub sign-up failed.");
      setOauthLoading("");
    }
  };

  return (
    <main className="relative min-h-screen h-auto w-full overflow-x-hidden overflow-y-visible workspace-ambient-bg text-slate-900 dark:text-slate-100">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:28px_28px]" />
      <div aria-hidden="true" className="pointer-events-none fixed -top-32 -left-32 z-0 h-96 w-96 rounded-full bg-accent/10 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none fixed bottom-10 right-1/4 z-0 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl" />
      <div className="fixed top-5 right-5 sm:top-7 sm:right-8 z-40 hidden lg:block"><ThemePaletteControl /></div>
      <div className="relative z-10 min-h-screen h-auto overflow-visible grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] xl:grid-cols-[1.1fr_0.9fr] 2xl:grid-cols-[1.12fr_0.88fr]">
      {/* LEFT: MATCHES THE LOGIN PAGE BRANDING LAYOUT */}
      <section className="relative flex min-w-0 flex-col justify-between px-6 py-8 sm:px-10 sm:py-10 lg:px-12 lg:py-12 xl:px-16 2xl:px-20">
        {/* Brand header */}
        <header className="relative z-10 flex items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-white shadow-md shadow-accent/25">
            <Code2 size={21} />
          </div>
          <div>
            <span className="block text-lg font-bold tracking-tight text-slate-950 dark:text-white leading-none">CodeCollab</span>
            <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">Developer Workspace</span>
          </div>
          </div>
          <div className="lg:hidden"><ThemePaletteControl compact /></div>
        </header>

        {/* Signup-focused hero and interactive product preview */}
        <div className="relative z-10 my-12 lg:my-auto w-full max-w-[600px] space-y-7">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3.5 py-1.5 mb-5 mt-2 backdrop-blur-sm">
              <Sparkles size={13} className="text-accent-text" />
              <span className="text-xs font-semibold tracking-wide text-accent-text">Your next project starts here</span>
            </div>
            <h1 className="text-4xl sm:text-5xl xl:text-[54px] font-bold leading-[1.1] tracking-tight text-slate-950 dark:text-white" style={{ textWrap: "balance" }}>
              Bring your ideas to life. <span className="text-accent-text block sm:inline">Build together.</span>
            </h1>
            <p className="mt-4 text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
              Create your CodeCollab account, invite your teammates, and turn every coding session into shared progress.
            </p>
          </div>

          {/* Interactive editor / team preview styled like the login page terminal */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 shadow-xl shadow-slate-900/5 dark:shadow-black/30 backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/60">
              <div className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-400/90"/><span className="h-2.5 w-2.5 rounded-full bg-amber-400/90"/><span className="h-2.5 w-2.5 rounded-full bg-emerald-400/90"/></div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setShowcaseTab("editor")} aria-pressed={showcaseTab === "editor"} className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${showcaseTab === "editor" ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm" : "text-slate-500 hover:text-slate-900 dark:hover:text-white"}`}><Code2 size={12} className="mr-1 inline"/>Editor</button>
                <button type="button" onClick={() => setShowcaseTab("preview")} aria-pressed={showcaseTab === "preview"} className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${showcaseTab === "preview" ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm" : "text-slate-500 hover:text-slate-900 dark:hover:text-white"}`}><Users size={12} className="mr-1 inline"/>Team activity</button>
              </div>
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"/>{showcaseContent[showcaseTab].status}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200/70 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5"><Terminal size={13}/>{showcaseContent[showcaseTab].file}</span>
              <span>CodeCollab preview</span>
            </div>
            <div className="min-h-[190px] p-4 sm:p-5 font-mono text-xs sm:text-[13px] leading-7 select-none">
              {showcaseContent[showcaseTab].lines.map((line, index) => (
                <div key={`${showcaseTab}-${index}`} className="flex min-h-7">
                  <span className="mr-5 w-5 shrink-0 select-none text-right text-slate-400/70">{index + 1}</span>
                  <span className={line.startsWith("●") ? "text-emerald-600 dark:text-emerald-400" : line.includes("const") || line.includes("room") ? "text-violet-600 dark:text-violet-400" : "text-slate-700 dark:text-slate-300"}>{line || " "}</span>
                </div>
              ))}
              <span className="ml-10 inline-block h-3.5 w-1.5 translate-y-0.5 animate-pulse bg-accent" />
            </div>
            <div className="flex items-center justify-between px-4 py-2 border-t border-slate-200/70 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5"><Zap size={12} className="text-accent-text"/> Shared workspace preview</span>
              <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500"/> Connected</span>
            </div>
          </div>

          {/* Clickable feature rows */}
          <div className="grid gap-4 sm:gap-5">
            {[
              { id: "realtime", title: "Real-time collaboration", description: "Invite teammates and work in the same coding room.", icon: Users },
              { id: "fast", title: "A focused workspace", description: "Keep code, people, and project conversations together.", icon: Zap },
              { id: "secure", title: "Your workspace, protected", description: "Create an account to keep your rooms and profile connected.", icon: ShieldCheck },
            ].map((feature) => {
              const FeatureIcon = feature.icon;
              const selected = activeFeature === feature.id;
              return (
                <button key={feature.id} type="button" onClick={() => setActiveFeature(feature.id)} aria-pressed={selected} className={`group flex w-full items-center gap-4 rounded-xl text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${selected ? "" : "opacity-80 hover:opacity-100"}`}>
                  <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border transition-all duration-300 group-hover:scale-105 ${selected ? "border-accent/40 bg-accent/15 text-accent-text shadow-sm shadow-accent/10" : "border-accent/20 bg-accent/10 text-accent-text group-hover:bg-accent/20"}`}><FeatureIcon size={27} strokeWidth={1.8}/></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base sm:text-lg font-bold leading-snug tracking-tight text-slate-900 dark:text-slate-100">{feature.title}</span>
                    <span className="mt-1 block text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">{feature.description}</span>
                  </span>
                  {selected && <CheckCircle2 size={17} className="shrink-0 text-accent-text"/>}
                </button>
              );
            })}
          </div>
        </div>

        <footer className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-6 text-xs text-slate-500 dark:text-slate-400">
          <span>© {new Date().getFullYear()} CodeCollab Inc.</span>
          <span className="flex items-center gap-1.5"><CheckCircle2 size={14} className="text-emerald-500"/> Ready for your next idea</span>
        </footer>
      </section>

      {/* Right Authentication Panel */}
      <section className="!static relative h-auto min-h-screen overflow-visible flex min-w-0 flex-col items-center justify-start px-5 py-10 sm:px-8 sm:py-12 lg:px-8 lg:pt-24 lg:pb-14 xl:px-10 2xl:px-12">
        <div className="!static relative w-full max-w-[480px] glass-panel border border-slate-200/70 dark:border-slate-700/70 rounded-2xl p-6 sm:p-8 lg:p-8 xl:p-9 space-y-6 shadow-xl shadow-slate-900/[0.04] dark:shadow-black/20">
          <div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Create your account
            </h2>
            <p className="mt-2 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
              Register with email and password or continue with OAuth.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 px-4 py-3 rounded-lg text-sm"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleEmailSignup} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="signup-first"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  First name
                </label>
                <input
                  id="signup-first"
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Alex"
                  className="w-full h-11 sm:h-12 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
              <div>
                <label
                  htmlFor="signup-last"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Last name
                </label>
                <input
                  id="signup-last"
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Rivera"
                  className="w-full h-11 sm:h-12 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Email address
              </label>
              <input
                id="signup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 sm:h-12 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div>
              <label
                htmlFor="signup-password"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full h-11 sm:h-12 pl-3.5 pr-11 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-accent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 h-11 sm:h-12 px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-confirm"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Confirm password
              </label>
              <input
                id="signup-confirm"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                className="w-full h-11 sm:h-12 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 pt-1">
              <input
                type="checkbox"
                checked={agreeToTerms}
                onChange={(e) => setAgreeToTerms(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-700 text-accent focus:ring-accent"
              />
              <span>I agree to the workspace terms and conditions</span>
            </label>

            <button
              type="submit"
              disabled={isLoading || !authReady || Boolean(oauthLoading)}
              className="w-full h-11 sm:h-12 inline-flex items-center justify-center gap-2 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Creating account...</span>
                </>
              ) : (
                <>
                  <span>Create account</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            <span className="shrink mx-3 text-xs text-slate-400 uppercase tracking-wider">
              or
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleGoogleSignUp}
              disabled={isLoading || !authReady || Boolean(oauthLoading)}
              className="h-10 sm:h-11 inline-flex items-center justify-center gap-2 px-3 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-white/90 dark:hover:bg-slate-800/80 text-slate-900 dark:text-slate-100 text-xs font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
              <span>{oauthLoading === "google" ? "Redirect..." : "Google"}</span>
            </button>

            <button
              type="button"
              onClick={handleGithubSignUp}
              disabled={isLoading || !authReady || Boolean(oauthLoading)}
              className="h-10 sm:h-11 inline-flex items-center justify-center gap-2 px-3 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-white/90 dark:hover:bg-slate-800/80 text-slate-900 dark:text-slate-100 text-xs font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                />
              </svg>
              <span>{oauthLoading === "github" ? "Redirect..." : "GitHub"}</span>
            </button>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
            <span>Already have an account?</span>
            <button
              type="button"
              onClick={() => router.push("/auth/login")}
              className="font-medium text-accent-text hover:underline whitespace-nowrap"
            >
              Sign in
            </button>
          </div>
        </div>
      </section>
      </div>
    </main>
  );
}
