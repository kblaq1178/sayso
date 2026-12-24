import type { Metadata } from "next";
import { Inter, IBM_Plex_Mono } from "next/font/google";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Sayso — delivery receipts for creator videos",
  description:
    "Check a talking-head video against a campaign brief before it goes to the brand. Uses Vidaio, Kitani, and Hippius.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${sans.variable} ${mono.variable}`}>
        <header className="topbar">
          <div className="shell topbar-inner">
            <Link href="/" className="brand">
              <strong>Sayso</strong>
              <span>Check the cut before the brand sees it</span>
            </Link>
            <Nav />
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
