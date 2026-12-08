import "./globals.css";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata = { title: "Insurance Rater Agent", description: "Explainable broker-commission lookup for motor policies" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top">
          <div className="top-in">
            <Link href="/" className="brand"><span className="logo">%</span>Insurance Rater Agent</Link>
            <span className="sub">Explainable OD / TP brokerage lookup for Indian private-car policies</span>
          </div>
        </header>
        <main>{children}</main>
        <footer className="foot">
          Policy facts are read by an LLM with page-level evidence. Commission rates are looked up by deterministic code in the supplied insurer grids, and every step is cited.
          Uploaded PDFs and analyses are stored in Supabase (Postgres + Storage), so they persist across refreshes, restarts and redeploys.
        </footer>
      </body>
    </html>
  );
}
