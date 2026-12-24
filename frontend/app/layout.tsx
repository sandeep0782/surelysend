import Script from "next/script";
import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
});

const assistant = localFont({
  src: "../fonts/Assistant-VariableFont_wght.ttf",
  variable: "--font-assistant",
  weight: "200 800",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://surelysend.com"),
  title: "SurelySend",
  description: "WhatsApp Campaign Management Platform",

  // Google AdSense site verification
  other: {
    "google-adsense-account": "ca-pub-4502139235107764",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable)}>
      <body className={`${assistant.variable} font-sans antialiased`}>
        <Script
          id="google-adsense"
          async
          strategy="afterInteractive"
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4502139235107764"
          crossOrigin="anonymous"
        />

        {children}
      </body>
    </html>
  );
}
