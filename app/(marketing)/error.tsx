"use client"

import { useEffect } from "react"
import * as Sentry from "@sentry/nextjs"
import { ErrorView } from "@/components/shared/error-view"

export default function MarketingErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return <ErrorView error={error} reset={reset} />
}
