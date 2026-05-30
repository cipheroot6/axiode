"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, Lock, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GithubIcon as Github } from "@/components/shared/github-icon";
import { GoogleIcon as Google } from "@/components/shared/google-icon";
import { signIn } from "next-auth/react";
import { toast } from "sonner";


export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-[360px] mx-auto mt-20 text-center text-muted-foreground">
          Loading...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";
  const rawCallback = searchParams.get("callbackUrl");
  const signupHref = rawCallback ? `/signup?callbackUrl=${encodeURIComponent(rawCallback)}` : "/signup";
  const errorParam = searchParams.get("error");

  // Show a helpful message when OAuth sign-in is blocked
  // This happens when a credential account exists with an unverified email
  useState(() => {
    if (errorParam === "AccessDenied") {
      toast.error(
        "An account with this email already exists. Please sign in with your password, or verify your email first to use OAuth.",
        { duration: 8000 }
      );
    } else if (errorParam === "OAuthAccountNotLinked") {
      toast.error(
        "This email is already linked to another sign-in method. Try a different provider or use your password.",
        { duration: 8000 }
      );
    }
  });

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = (formData.get("email") as string)?.trim().toLowerCase() ?? "";
    const password = formData.get("password") as string;

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        toast.error("Invalid email or password.");
        setLoading(false);
        return;
      }

      router.push(callbackUrl);
    } catch (error) {
      console.error("Login failed:", error);
      toast.error("An unexpected error occurred.");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[360px] space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-1000 ease-out">
      <div className="flex flex-col items-center space-y-3 text-center">
        <div className="space-y-1">
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl whitespace-nowrap">
            Welcome back
          </h1>
        </div>
      </div>

      <Card className="border border-white/[0.08] bg-neutral-950/50 backdrop-blur-2xl shadow-[0_32px_64px_-16px_rgba(0,0,0,1)] overflow-hidden relative transition-all duration-500 hover:border-white/[0.15]">
        {/* Premium Top Border Glow */}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />

        <CardHeader className="space-y-0 px-3 pt-2 pb-0 text-center">
          <CardTitle className="text-2xl font-bold tracking-tight">
            Sign in
          </CardTitle>
        </CardHeader>

        <CardContent className="grid gap-4 px-3 pt-2 pb-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80 relative z-50"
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
                  placeholder="••••••••"
                  className="h-11 pl-10 bg-white/[0.03] border-white/10 focus:border-primary/50 focus:ring-primary/20 transition-all duration-300 text-base"
                />
              </div>
            </div>

            <Button
              className="w-full h-12 text-base font-bold shadow-[0_0_20px_rgba(var(--primary),0.3)] hover:shadow-[0_0_30px_rgba(var(--primary),0.5)] transition-all duration-500 bg-primary text-primary-foreground group"
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In to Dashboard
                  <ArrowRight className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
                </>
              )}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex flex-col space-y-4 px-3 py-3 bg-white/[0.01] border-t border-white/[0.04]">
          <div className="text-sm text-muted-foreground pt-3 text-center">
            Don&apos;t have an account?
            <span className="block mt-1">
              <Link
                href={signupHref}
                prefetch={false}
                className="text-primary hover:text-primary/80 transition-colors font-bold underline underline-offset-4 decoration-2 decoration-primary/30 hover:decoration-primary"
              >
                Create one for free
              </Link>
            </span>
          </div>
          <div className="text-center pt-2">
            <Link
              href="/forgot-password"
              prefetch={false}
              className="relative z-50 text-[11px] uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors font-bold underline underline-offset-4 decoration-2 decoration-primary/20 cursor-pointer"
            >
              Forgot password?
            </Link>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
