import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "QuickKart | Fresh groceries, delivered",
  description: "Shop groceries and wellness essentials from QuickKart.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
