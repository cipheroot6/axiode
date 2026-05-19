"use client"

import { useEffect } from "react"
import * as Sentry from "@sentry/nextjs"
import { ErrorView } from "@/components/shared/error-view"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset?: () => void
}) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <html lang="en">
      <body className="bg-black text-white antialiased">
        <ErrorView error={error} reset={reset} />
      </body>
    </html>
  )
}
