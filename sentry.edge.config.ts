// This file configures the initialization of Sentry on the edge runtime.
// See https://docs.sentry.io/platforms/javascript/guides/nextjs/ for more info.

import * as Sentry from "@sentry/nextjs"

const dsn = process.env.SENTRY_DSN

if (dsn) {
  Sentry.init({
    dsn,
    tracesSampleRate: 0.1,
  })
}
