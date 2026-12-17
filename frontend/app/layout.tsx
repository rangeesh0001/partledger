import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PartLedger — Global Service Parts Cost, LSP Audit & Inventory Control",
  description:
    "Enterprise service-parts cost-to-serve control, 3-way freight invoice auditing, stocking-vs-expedite optimization, and upstream supplier root-cause traceability.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
