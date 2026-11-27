"use client";

import { useState, useEffect } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Rocket,
  ArrowRight,
  Users,
  Copy,
  Check,
  AlertCircle,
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
import { toast } from "sonner";

import { createWorkspace } from "@/actions/workspace";

export default function OnboardingPage() {
  const { data: session, status } = useSession();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [isCheckingWorkspace, setIsCheckingWorkspace] = useState(true);
  const [copied, setCopied] = useState(false);
  const [workspaceName, _setWorkspaceName] = useState("");
  const [workspaceSlug, setWorkspaceSlug] = useState("");
  const isSlugChecking = false;
  const slugError = "";
  const [inviteLink, setInviteLink] = useState("axiode.vercel.app/join/...");
  const router = useRouter();

  // Auth guard: redirect unauthenticated users to login
  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  // Workspace guard: redirect users who already have a workspace to dashboard
  useEffect(() => {
    if (status === "authenticated") {
      fetch("/api/user/workspace-status")
        .then((res) => {
          if (!res.ok) throw new Error("Failed to fetch");
          return res.json();
        })
        .then((data) => {
          if (data.hasWorkspace) {
            router.replace("/dashboard");
          } else {
            setIsCheckingWorkspace(false);
          }
        })
        .catch(() => setIsCheckingWorkspace(false));
    } else if (status === "unauthenticated") {
      queueMicrotask(() => setIsCheckingWorkspace(false));
    }
  }, [status, router]);

  const displayName =
    session?.user?.name || session?.user?.email?.split("@")[0] || "Developer";

  // Derive slug from workspace name, but allow manual override via slug input
  const setWorkspaceName = (name: string) => {
    _setWorkspaceName(name);
    setWorkspaceSlug(
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, ""),
    );
  };

  // Slug availability check is now handled on submission to keep it simple and avoid extra API calls
  // The regex in Zod will handle formatting errors

  const handleNextStep = async () => {
    if (step === 1) {
      if (!workspaceName.trim()) {
        toast.error("Please fill workspace name");
        return;
      }
      if (!workspaceSlug.trim()) {
        toast.error("Please provide a workspace URL");
        return;
      }
      setLoading(true);
      try {
        const result = await createWorkspace({
          name: workspaceName,
          slug: workspaceSlug,
        });
        if (!result.success) {
          toast.error(result.error);
          return;
        }
        toast.success("Workspace created successfully!");
        if (result.data?.inviteLink) {
          setInviteLink(result.data.inviteLink);
        }
        setStep(2);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Failed to create workspace";
        toast.error(message);
      } finally {
        setLoading(false);
      }
    } else {
      router.push("/dashboard");
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Show loading while checking auth
  if (status === "loading" || isCheckingWorkspace) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Don't render content for unauthenticated users (redirect is happening)
  if (status === "unauthenticated") {
    return null;
  }

  return (
    <div className="w-full max-w-[380px] space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-1000 ease-out">
      <div className="flex flex-col items-center space-y-3 text-center">
        <div className="relative">
          <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full animate-pulse" />
          <div className="relative rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 backdrop-blur-sm shadow-2xl">
            {step === 1 ? (
              <Rocket className="h-8 w-8 text-primary animate-bounce" />
            ) : (
              <Users className="h-8 w-8 text-primary animate-pulse" />
            )}
          </div>
        </div>
        <div className="space-y-1">
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            {step === 1 ? `Welcome, ${displayName}` : "Invite Your Team"}
          </h1>
          <p className="text-base text-muted-foreground max-w-[340px] mx-auto">
            {step === 1
              ? "Let's configure your workspace for peak performance."
              : "Share this link with your teammates to get them on board."}
          </p>
        </div>
      </div>

      <Card className="border-white/[0.08] bg-white/[0.02] backdrop-blur-2xl shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6)] overflow-hidden relative transition-all duration-500 hover:border-white/[0.12]">
        {/* Progress Bar */}
        <div className="absolute inset-x-0 top-0 h-1 bg-white/[0.04]">
          <div
            className="h-full bg-primary shadow-[0_0_10px_rgba(var(--primary),0.8)] transition-all duration-700 ease-in-out"
            style={{ width: `${step * 50}%` }}
          />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleNextStep();
          }}
        >
          <CardHeader className="p-8 pb-4">
            <CardTitle className="text-2xl font-bold tracking-tight">
              {step === 1 ? "Step 1: Identity" : "Step 2: Team"}
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              {step === 1
                ? "Establish your workspace presence."
                : "Copy your unique invitation link."}
            </CardDescription>
          </CardHeader>

          <CardContent className="grid gap-6 p-8 pt-4">
            {step === 1 ? (
              <div className="grid gap-5" suppressHydrationWarning={true}>
                <div className="grid gap-2">
                  <Label
                    htmlFor="name"
                    className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80"
                  >
                    Workspace Name
                  </Label>
                  <Input
                    id="name"
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder="Nebula Dynamics"
                    className="h-11 bg-white/[0.03] border-white/10 focus:border-primary/50 focus:ring-primary/20 transition-all duration-300 text-base"
                  />
                </div>
                <div className="grid gap-2">
                  <Label
                    htmlFor="slug"
                    className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80"
                  >
                    Unique Identifier (URL)
                  </Label>
                  <div className="relative">
                    <div className="flex items-center space-x-0 group">
                      <div className="h-11 flex items-center px-4 rounded-l-lg border border-r-0 border-white/10 bg-white/[0.02] text-sm text-muted-foreground group-focus-within:border-primary/50 group-focus-within:bg-white/[0.04] transition-all">
                        axiode.vercel.app/
                      </div>
                      <Input
                        id="slug"
                        value={workspaceSlug}
                        onChange={(e) =>
                          setWorkspaceSlug(
                            e.target.value.toLowerCase().replace(/\s+/g, "-"),
                          )
                        }
                        placeholder="nebula"
                        className={`h-11 rounded-l-none bg-white/[0.03] border-white/10 focus:border-primary/50 focus:ring-primary/20 transition-all duration-300 text-base ${slugError ? "border-red-500/50 focus:border-red-500" : ""}`}
                      />
                    </div>
                    {isSlugChecking && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      </div>
                    )}
                  </div>
                  {slugError && (
                    <div className="flex items-center mt-1 text-[11px] text-red-400 font-medium animate-in fade-in slide-in-from-top-1">
                      <AlertCircle className="h-3 w-3 mr-1" />
                      {slugError}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div
                className="grid gap-5 animate-in fade-in slide-in-from-right-4 duration-500"
                suppressHydrationWarning={true}
              >
                <div className="grid gap-3">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80">
                    Invitation Link
                  </Label>
                  <div className="flex items-center space-x-2 min-w-0">
                    <div className="flex-1 min-w-0 h-11 flex items-center px-4 rounded-lg border border-white/10 bg-white/[0.03] text-sm text-white font-mono">
                      <span className="truncate">{inviteLink}</span>
                    </div>
                    <Button
                      type="button"
                      onClick={copyToClipboard}
                      variant="outline"
                      className="h-11 px-3 border-white/10 bg-white/[0.05] hover:bg-white/[0.1] transition-all shrink-0"
                    >
                      {copied ? (
                        <Check className="h-4 w-4 text-green-400" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground/60 leading-relaxed uppercase tracking-wider">
                    Anyone with this link can join your workspace as a member.
                  </p>
                </div>
              </div>
            )}
          </CardContent>

          <CardFooter className="flex flex-col p-8 pt-0">
            <Button
              type="submit"
              disabled={loading || (step === 1 && !!slugError)}
              className="w-full h-12 text-base font-bold shadow-[0_0_20px_rgba(var(--primary),0.3)] hover:shadow-[0_0_30px_rgba(var(--primary),0.5)] transition-all duration-500 bg-primary text-primary-foreground group"
            >
              {loading ? (
                <span className="flex items-center">
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Initializing...
                </span>
              ) : (
                <>
                  {step === 1 ? "Continue to Step 2" : "Launch Dashboard"}
                  <ArrowRight className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
                </>
              )}
            </Button>
            {step === 2 && !loading && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="mt-6 w-full text-xs text-muted-foreground hover:text-white transition-colors uppercase tracking-[0.2em] font-bold"
              >
                Go Back to Step 1
              </button>
            )}
          </CardFooter>
        </form>
      </Card>

      <div className="flex justify-center space-x-2">
        {[1, 2].map((i) => (
          <div
            key={i}
            className={`h-1.5 rounded-full transition-all duration-700 ease-out ${
              i === step
                ? "w-12 bg-primary shadow-[0_0_8px_rgba(var(--primary),0.6)]"
                : "w-3 bg-white/10 hover:bg-white/20"
            }`}
          />
        ))}
      </div>

      <div className="flex justify-center pt-4">
        <button
          onClick={() => signOut({ callbackUrl: "/" })}
          className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/60 hover:text-white transition-colors"
        >
          Sign Out & Cancel
        </button>
      </div>
    </div>
  );
}
