import "./globals.css";

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { getAppUrl } from "@/lib/url";

import { Providers } from "./providers";

function getMetadataBase(): URL {
  try {
    return new URL(getAppUrl());
  } catch {
    return new URL("https://authmoji.com");
  }
}

const title = "Authmoji | Two Factor Authentication with Flair";
const description =
  "Simple and fun 2FA. Use Authmoji for two factor authentication without any extra apps.";

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title,
  description,
  openGraph: {
    title,
    description,
    url: "https://authmoji.com",
    siteName: "Authmoji",
    type: "website",
    images: [
      {
        url: "/authmoji.png",
        alt: "Authmoji",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@authmoji",
    title,
    description,
    images: ["/authmoji.png"],
  },
  icons: {
    icon: "data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🔑</text></svg>",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
