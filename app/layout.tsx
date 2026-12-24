import type { Metadata } from "next";
import { Fraunces, Outfit, IBM_Plex_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const sans = Outfit({ subsets: ["latin"], variable: "--font-sans" });
const serif = Fraunces({ subsets: ["latin"], variable: "--font-serif" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Sayso — delivery receipts for creator videos",
  description:
    "Check a talking-head video against a campaign brief before it goes to the brand. Uses Vidaio, Kitani, and Hippius.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${sans.variable} ${serif.variable} ${mono.variable}`}>
        <header className="topbar">
          <div className="shell topbar-inner">
            <Link href="/" className="brand">
              <strong>Sayso</strong>
              <span>Check the cut before the brand sees it</span>
            </Link>
            <nav className="nav">
              <Link href="/">Home</Link>
              <Link href="/briefs">Briefs</Link>
              <Link href="/runs/new">New check</Link>
            </nav>
          </div>
        </header>
        {children}
        <footer className="shell footer">
          Sayso produces a delivery receipt. A missing subnet key leaves that check UNVERIFIED.
        </footer>
      </body>
    </html>
  );
}
