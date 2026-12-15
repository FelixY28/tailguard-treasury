import type { Metadata } from "next";
import "./globals.css";
import Providers from "./providers";
export const metadata: Metadata = {
  title: "Tailguard Treasury | Solana liquidity patrol",
  description: "Check a USDC payment against your Solana treasury. Investigate the assets that could leave you short.",
  icons: {icon:"/mark.svg"}
};
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="en"><body><Providers>{children}</Providers></body></html>
}
