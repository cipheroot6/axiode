"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Mail,
  ShieldCheck,
  Zap,
  Lock,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GithubIcon as Github } from "@/components/shared/github-icon";
import { GoogleIcon as Google } from "@/components/shared/google-icon";
import { signup } from "@/actions/auth";
import { signIn } from "next-auth/react";
import { toast } from "sonner";

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="w-full max-w-[360px] mx-auto mt-20 text-center text-muted-foreground">Loading...</div>}>
      <SignupForm />
    </Suspense>
  );
}

function SignupForm() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/onboarding";

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    // Grab credentials before signup so we can auto-login after
    const email = (formData.get("email") as string)?.trim().toLowerCase() ?? "";
    const password = formData.get("password") as string;

    try {
      const result = await signup(formData);
      if (!result.success) {
        toast.error(result.error);
        setLoading(false);
        return;
      }

      // Auto sign-in and redirect to onboarding (first-time workspace setup)
      const signInResult = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (signInResult?.error) {
        toast.error("Account created. Please sign in.");
        router.push("/login");
        return;
      }

      router.push(callbackUrl);
    } catch (error) {
      console.error("Signup failed:", error);
      toast.error("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[360px] space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-1000 ease-out">
      <div className="flex flex-col items-center space-y-3 text-center">
        <div className="relative">
          <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full animate-pulse" />
          <div className="relative rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 backdrop-blur-sm shadow-2xl">
            <Github className="h-8 w-8 text-primary" />
          </div>
        </div>
        <div className="space-y-1">
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            Join DevPulse
          </h1>
          <p className="text-base text-muted-foreground max-w-[300px] mx-auto">
            The modern standard for developer productivity tracking.
          </p>
        </div>
      </div>

      <Card className="border border-white/[0.08] bg-neutral-950/50 backdrop-blur-2xl shadow-[0_32px_64px_-16px_rgba(0,0,0,1)] overflow-hidden relative transition-all duration-500 hover:border-white/[0.15]">
        {/* Premium Top Border Glow */}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />

        <CardHeader className="space-y-2 p-8 pb-4">
          <CardTitle className="text-2xl font-bold tracking-tight">
            Create your account
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Get started for free with a 7-day trial.
          </CardDescription>
        </CardHeader>

        <CardContent className="grid gap-6 p-8 pt-4">
          <div className="grid grid-cols-2 gap-4">
            <Button
              variant="outline"
              onClick={() => signIn("github", { callbackUrl })}
              className="h-12 text-sm border-white/10 bg-white/[0.03] hover:bg-white/[0.08] hover:text-white transition-all duration-300 group relative overflow-hidden"
            >
              <Github className="mr-2 h-5 w-5 transition-transform group-hover:scale-110" />
              GitHub
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.05] to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
            </Button>

            <Button
              variant="outline"
              onClick={() => signIn("google", { callbackUrl })}
              className="h-12 text-sm border-white/10 bg-white/[0.03] hover:bg-white/[0.08] hover:text-white transition-all duration-300 group relative overflow-hidden"
            >
              <Google className="mr-2 h-5 w-5 transition-transform group-hover:scale-110" />
              Google
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.05] to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
            </Button>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-white/[0.06]" />
            </div>
            <div className="relative flex justify-center text-[10px] uppercase tracking-[0.2em]">
              <span className="bg-[#050505] px-4 text-muted-foreground font-semibold">
                Or with email
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="grid gap-5">
            <div className="grid gap-2">
              <Label
                htmlFor="email"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80"
              >
                Email Address
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50" />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  required
                  placeholder="name@company.com"
                  className="h-11 pl-10 bg-white/[0.03] border-white/10 focus:border-primary/50 focus:ring-primary/20 transition-all duration-300 text-base"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label
                htmlFor="password"
                title="Password"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80"
              >
                Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50" />
                <Input
                  id="password"
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  placeholder="••••••••"
                  className="h-11 pl-10 bg-white/[0.03] border-white/10 focus:border-primary/50 focus:ring-primary/20 transition-all duration-300 text-base"
                />
              </div>
              <p className="text-[10px] text-muted-foreground/40 uppercase tracking-widest pl-1">
                Min. 8 characters
              </p>
            </div>

            <Button
              className="w-full h-12 text-base font-bold shadow-[0_0_20px_rgba(var(--primary),0.3)] hover:shadow-[0_0_30px_rgba(var(--primary),0.5)] transition-all duration-500 bg-primary text-primary-foreground group"
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  Create Account
                  <ArrowRight className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
                </>
              )}
            </Button>
          </form>

          <div className="flex flex-col space-y-3 pt-2">
            <div className="flex items-center text-xs text-muted-foreground/70 space-x-2">
              <ShieldCheck className="h-4 w-4 text-primary/60" />
              <span>Enterprise-grade security included</span>
            </div>
            <div className="flex items-center text-xs text-muted-foreground/70 space-x-2">
              <Zap className="h-4 w-4 text-primary/60" />
              <span>Instant synchronization across devices</span>
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex flex-col space-y-4 p-8 pt-0 bg-white/[0.01] border-t border-white/[0.04]">
          <div className="text-sm text-muted-foreground pt-4 text-center">
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-primary hover:text-primary/80 transition-colors font-bold underline underline-offset-4 decoration-2 decoration-primary/30 hover:decoration-primary"
            >
              Sign in here
            </Link>
          </div>
        </CardFooter>
      </Card>

      <footer className="px-8 text-center text-[11px] text-muted-foreground/50 leading-relaxed uppercase tracking-widest font-medium">
        By continuing, you agree to our{" "}
        <Link
          href="/terms"
          className="hover:text-primary transition-colors border-b border-white/10"
        >
          Terms
        </Link>{" "}
        &{" "}
        <Link
          href="/privacy"
          className="hover:text-primary transition-colors border-b border-white/10"
        >
          Privacy
        </Link>
      </footer>
    </div>
  );
}
