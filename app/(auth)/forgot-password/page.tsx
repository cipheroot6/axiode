"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Mail, ArrowRight, Loader2 } from "lucide-react";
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
import { signIn } from "next-auth/react";
import { toast } from "sonner";

export default function ForgotPasswordPage() {
  useRouter();
  const [loading, setLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = (formData.get("email") as string)?.trim().toLowerCase() ?? "";

    try {
      const result = await signIn("email", {
        email,
        redirect: false,
        callbackUrl: "/dashboard",
      });

      if (result?.error) {
        toast.error("Failed to send magic link. Please try again.");
        setLoading(false);
        return;
      }

      setIsSent(true);
      toast.success("Magic link sent successfully!");
    } catch (error) {
      console.error("Forgot password failed:", error);
      toast.error("An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[360px] space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-1000 ease-out">
      <div className="flex flex-col items-center space-y-3 text-center">
        <div className="relative">
          <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full animate-pulse" />
          <div className="relative rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 backdrop-blur-sm shadow-2xl">
            <KeyRound className="h-8 w-8 text-primary" />
          </div>
        </div>
        <div className="space-y-1">
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl whitespace-nowrap">
            Forgot Password
          </h1>
          <p className="text-base text-muted-foreground max-w-[320px] mx-auto">
            Enter your email to receive a secure magic link to regain access.
          </p>
        </div>
      </div>

      <Card className="border border-white/[0.08] bg-neutral-950/50 backdrop-blur-2xl shadow-[0_32px_64px_-16px_rgba(0,0,0,1)] overflow-hidden relative transition-all duration-500 hover:border-white/[0.15]">
        {/* Premium Top Border Glow */}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />

        <CardHeader className="space-y-1 px-3 pt-2 pb-0 text-center">
          <CardTitle className="text-2xl font-bold tracking-tight">
            Recovery Link
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            We will email you a magic link to instantly log you in.
          </CardDescription>
        </CardHeader>

        <CardContent className="grid gap-4 px-3 pt-2 pb-4">
          {isSent ? (
            <div className="flex flex-col items-center justify-center py-6 text-center space-y-4 animate-in zoom-in-95 duration-500">
              <div className="h-16 w-16 rounded-full bg-green-500/10 flex items-center justify-center border border-green-500/20">
                <Mail className="h-8 w-8 text-green-400" />
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold text-lg text-white">
                  Check your email
                </h3>
                <p className="text-sm text-muted-foreground max-w-[280px]">
                  A magic link has been sent to your email address. Click the
                  link to securely sign in.
                </p>
              </div>
            </div>
          ) : (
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

              <Button
                className="w-full h-12 text-base font-bold shadow-[0_0_20px_rgba(var(--primary),0.3)] hover:shadow-[0_0_30px_rgba(var(--primary),0.5)] transition-all duration-500 bg-primary text-primary-foreground group mt-2"
                type="submit"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending link...
                  </>
                ) : (
                  <>
                    Send Magic Link
                    <ArrowRight className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </Button>
            </form>
          )}
        </CardContent>

        <CardFooter className="flex flex-col space-y-4 px-3 py-3 bg-white/[0.01] border-t border-white/[0.04]">
          <div className="text-sm text-muted-foreground pt-3 text-center">
            Remember your password?
            <span className="block mt-1">
              <Link
                href="/login"
                prefetch={false}
                className="relative z-50 text-primary hover:text-primary/80 transition-colors font-bold underline underline-offset-4 decoration-2 decoration-primary/30 hover:decoration-primary cursor-pointer"
              >
                Sign in instead
              </Link>
            </span>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
