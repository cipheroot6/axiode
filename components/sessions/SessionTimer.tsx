"use client";

import { useState } from "react";
import { useTimer } from "@/hooks/useTimer";
import { createCodingSession } from "@/actions/sessions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Play, Square } from "lucide-react";

interface SessionTimerProps {
  workspaceId: string;
}

export function SessionTimer({ workspaceId }: SessionTimerProps) {
  const { isRunning, elapsed, start, stop, reset } = useTimer();
  const [project, setProject] = useState("");
  const [language, setLanguage] = useState("");
  const [notes, setNotes] = useState("");
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stopData, setStopData] = useState<{
    startedAt: Date;
    endedAt: Date;
    durationSeconds: number;
  } | null>(null);

  const hours = Math.floor(elapsed / 3600);
  const minutes = Math.floor((elapsed % 3600) / 60);
  const seconds = elapsed % 60;
  const formattedTime = [
    hours.toString().padStart(2, "0"),
    minutes.toString().padStart(2, "0"),
    seconds.toString().padStart(2, "0"),
  ].join(":");

  const handleStart = () => {
    if (!project.trim() || !language.trim()) {
      setError("Project and Category are required to start a session.");
      return;
    }
    setError(null);
    start();
  };

  const handleStop = () => {
    const data = stop();
    setStopData(data);
    setShowConfirmDialog(true);
  };

  const handleConfirm = async () => {
    if (!stopData) return;
    if (!project.trim() || !language.trim()) {
      setError("Project and Category are required.");
      return;
    }
    setIsSubmitting(true);
    setError(null);

    try {
      const result = await createCodingSession({
        workspaceId,
        project: project.trim(),
        language: language.trim(),
        durationSeconds: stopData.durationSeconds,
        notes: notes.trim() || undefined,
        startedAt: stopData.startedAt.toISOString(),
        endedAt: stopData.endedAt.toISOString(),
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      reset();
      setShowConfirmDialog(false);
      setStopData(null);
      setNotes("");
    } catch {
      setError("Failed to save session");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    setShowConfirmDialog(false);
    setError(null);
  };

  return (
    <>
      <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
        <CardContent className="flex flex-col items-center gap-6 py-8">
          <div className="text-4xl font-mono tabular-nums tracking-wider">
            {formattedTime}
          </div>

          <div className="flex w-full max-w-sm flex-col gap-4">
            <div className="grid gap-2">
              <Label htmlFor="project">Project</Label>
              <Input
                id="project"
                placeholder="e.g. dev-pulse, client-abc"
                value={project}
                onChange={(e) => {
                  setProject(e.target.value);
                  if (error) setError(null);
                }}
                disabled={isRunning}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="language">Category</Label>
              <Input
                id="language"
                placeholder="e.g. Meeting, Research, Debugging, Coding"
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  if (error) setError(null);
                }}
                disabled={isRunning}
              />
            </div>
          </div>

          {error && !showConfirmDialog && (
            <div className="text-sm text-destructive font-medium text-center">
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <Button
              variant="default"
              size="lg"
              onClick={handleStart}
              disabled={isRunning}
            >
              <Play />
              Start
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={handleStop}
              disabled={!isRunning}
            >
              <Square />
              Stop
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Activity</DialogTitle>
            <DialogDescription>
              Confirm your tracked activity details.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="text-muted-foreground">Duration</div>
              <div className="text-right font-medium">{formattedTime}</div>
              <div className="text-muted-foreground">Project</div>
              <div className="text-right font-medium">{project || "—"}</div>
              <div className="text-muted-foreground">Category</div>
              <div className="text-right font-medium">{language || "—"}</div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                placeholder="What did you work on?"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {error && <div className="text-sm text-destructive">{error}</div>}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={handleCancel}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button onClick={handleConfirm} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
