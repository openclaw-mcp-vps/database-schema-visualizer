import type { Metadata } from "next";
import { Space_Grotesk, IBM_Plex_Mono } from "next/font/google";

import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://dbvizpro.app"),
  title: "DBViz Pro | Interactive Database Schema Visualizer",
  description:
    "Generate interactive schema diagrams from any database connection string. Explore relationships, constraints, and table structures in minutes.",
  keywords: [
    "database schema visualizer",
    "ERD generator",
    "postgres schema diagram",
    "mysql schema mapping",
    "sqlite schema tool",
  ],
  openGraph: {
    title: "DBViz Pro | Interactive Database Schema Visualizer",
    description:
      "Connect to Postgres, MySQL, or SQLite and instantly generate an interactive schema diagram you can export and share.",
    url: "https://dbvizpro.app",
    siteName: "DBViz Pro",
    type: "website",
    images: [
      {
        url: "/og-image.svg",
        width: 1200,
        height: 630,
        alt: "DBViz Pro schema visualizer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "DBViz Pro | Interactive Database Schema Visualizer",
    description:
      "Understand complex database schemas faster with visual diagrams and relationship mapping.",
    images: ["/og-image.svg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${spaceGrotesk.variable} ${ibmPlexMono.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
