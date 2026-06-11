// This file configures the initialization of Sentry on the server.
// The config you add here will be used whenever the server handles a request.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://931f62659a17ce53174af62d7c817f10@o4511325947625472.ingest.de.sentry.io/4511410955747408",

  // 100% → 10%: tracing 100% of requests adds Sentry span overhead to every
  // server invocation. 10% is standard for production; errors still captured at 100%.
  tracesSampleRate: 0.1,

  // Enable logs to be sent to Sentry
  enableLogs: true,

  // Enable sending user PII (Personally Identifiable Information)
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/options/#sendDefaultPii
  sendDefaultPii: true,
});
