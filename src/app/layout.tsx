import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IT Ops & App Hub",
  description: "Internal application dossier and squad activity hub",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
