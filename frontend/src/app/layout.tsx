import type { Metadata } from "next";
import { AuthProvider } from "@/hooks/useAuth";
import { PortalStoreProvider } from "@/lib/portal-store";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gabay — Thesis & Capstone Lifecycle System",
  description:
    "Web-based thesis and capstone lifecycle, FSM governance, and collaboration platform for BSCS and BSIT students, advisers, and coordinators.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Outfit:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans">
        <AuthProvider>
          <PortalStoreProvider>{children}</PortalStoreProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
