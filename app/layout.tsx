import type { Metadata } from "next";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { Providers } from "@/components/providers";
import { headers } from "next/headers";

export const metadata: Metadata = {
  title: "Axiode",
  description: "Productivity tracker for developers",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headersList = await headers();
  const nonce = headersList.get("x-nonce") || undefined;

  return (
    <html
      lang="en"
      className="h-full antialiased dark"
      suppressHydrationWarning
      nonce={nonce}
    >
      <body className="flex min-h-full flex-col overflow-x-hidden">
        <Providers>
          {children}
          <Analytics />
        </Providers>
      </body>
    </html>
  );
}
