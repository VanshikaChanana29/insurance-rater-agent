import "./globals.css";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata = { title: "Insurance Rater Agent", description: "Explainable broker-commission lookup for motor policies" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top">
          <Link href="/" className="brand">Insurance Rater Agent</Link>
          <span className="sub">Reads a motor policy, finds the OD/TP brokerage rate in the supplied grids, and shows every step it took.</span>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
