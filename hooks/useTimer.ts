"use client";

import { useState, useCallback } from "react";

export function useTimer() {
  const [isRunning, setIsRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const start = useCallback(() => setIsRunning(true), []);
  const stop = useCallback(() => setIsRunning(false), []);
  const reset = useCallback(() => setElapsed(0), []);

  return { isRunning, elapsed, start, stop, reset };
}
