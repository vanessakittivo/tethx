import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "./components/providers";

const satoshi = localFont({
  src: [
    { path: "./fonts/Satoshi-Variable.woff2", weight: "300 900", style: "normal" },
    { path: "./fonts/Satoshi-VariableItalic.woff2", weight: "300 900", style: "italic" },
  ],
  variable: "--font-satoshi",
  display: "swap",
});
const generalSans = localFont({
  src: [
    { path: "./fonts/GeneralSans-Variable.woff2", weight: "200 700", style: "normal" },
    { path: "./fonts/GeneralSans-VariableItalic.woff2", weight: "200 700", style: "italic" },
  ],
  variable: "--font-general-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Tethx — Collateral Infrastructure on Solana",
  description: "Tethx is an open collateral coordination protocol built on Solana for verifying asset commitments, preventing conflicting pledges and enforcing programmable collateral release conditions.",
  openGraph: {
    title: "Tethx — Collateral Infrastructure on Solana",
    description: "One asset. One active claim. Open collateral coordination infrastructure on Solana.",
    images: ["/brand/sculpture-isolated.png"],
  },
  twitter: { card: "summary_large_image" },
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${satoshi.variable} ${generalSans.variable}`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
