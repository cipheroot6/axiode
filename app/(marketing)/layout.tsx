import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Axiode — Stop Losing Billable Hours",
  description:
    "Axiode captures every billable minute silently inside your developers' IDE. No timesheets, no manual entry, no developer pushback. Recover the 33% of billable time your agency is currently losing.",
  openGraph: {
    title: "Axiode — Why a Third of Your Billable Hours Never Get Invoiced",
    description:
      "IDE-native time capture for web development agencies. Recover the 33% of billable time your team is currently losing — automatically, without touching their workflow.",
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
