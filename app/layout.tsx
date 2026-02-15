import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Delta CPA - Accounting & Tax for Veterinary Practices",
  description:
    "Close by Day 15. Vet Profit Scorecard. Quarterly Tax Planning. On-time or credited.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
