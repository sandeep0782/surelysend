import type { Metadata } from "next";
import type { CSSProperties } from "react";
import localFont from "next/font/local";
import "./globals.css";

const assistant = localFont({
  src: "../fonts/Assistant-VariableFont_wght.ttf",
  variable: "--font-assistant",
  weight: "200 800",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://surelysend.com"),
  title: "SurelySend",
  description:
    "Free customer engagement software for WhatsApp, email and AI voice campaigns; actual applicable provider costs only.",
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
    <html
      lang="en"
      className={assistant.variable}
      style={
        { "--font-sans": "var(--font-assistant)" } as CSSProperties
      }
    >
      <body className={`${assistant.className} antialiased`}>
        {children}
      </body>
    </html>
  );
}
