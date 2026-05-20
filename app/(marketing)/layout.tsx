import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "DevPulse — Productivity Intelligence for Engineering Teams",
  description:
    "Real-time developer productivity tracking for agency owners. Monitor coding sessions, commits, and team output. Start your free trial today.",
  openGraph: {
    title: "DevPulse — See What Your Team Actually Ships",
    description:
      "Real-time developer productivity tracking for agency owners. Monitor coding sessions, commits, and team output.",
    type: "website",
  },
};

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
