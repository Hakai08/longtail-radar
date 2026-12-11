import type { Metadata } from "next";
import "./globals.css";
import "@solana/wallet-adapter-react-ui/styles.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "LongTail Radar — Solana Long-Tail Token Intelligence",
  description:
    "AI-powered discovery terminal for under-the-radar Solana tokens: live GeckoTerminal pools, CoinGecko cross-reference, deterministic rug-risk scoring, and an NL alpha screener.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
