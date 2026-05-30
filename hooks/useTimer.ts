"use client";

import { useState, useEffect, useRef } from "react";

export function useTimer() {
  const [isRunning, setIsRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startTimeRef = useRef<Date | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        if (!startTimeRef.current) return;
        setElapsed(
          Math.floor((Date.now() - startTimeRef.current.getTime()) / 1000),
        );
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isRunning]);

  function start() {
    startTimeRef.current = new Date();
    setElapsed(0);
    setIsRunning(true);
  }

  function stop() {
    setIsRunning(false);
    if (!startTimeRef.current) return null;
    return {
      startedAt: startTimeRef.current,
      endedAt: new Date(),
      durationSeconds: elapsed,
    };
  }

  function reset() {
    setIsRunning(false);
    setElapsed(0);
    startTimeRef.current = null;
  }

  return { isRunning, elapsed, start, stop, reset };
}
