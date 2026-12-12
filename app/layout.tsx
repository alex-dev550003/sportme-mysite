import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { Providers } from "./providers";
import { GoogleAnalytics } from "./components/GoogleAnalytics";
import { getServerLanguage, getServerVisitorCountry } from "./app/server-language";
import { languages } from "./app/languages";
import { siteCopy } from "./app/seo-copy";

const roboto = Roboto({
  variable: "--font-roboto",
  weight: "variable",
  subsets: ["latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const language = await getServerLanguage();
  const description = siteCopy.home[language].description;
  return {
  metadataBase: new URL("https://www.sportme.ro"),
  title: {
    default: "SportMe",
    template: "%s | SportMe",
  },
  description,
  manifest: "/manifest.webmanifest",
  applicationName: "SportMe",
  authors: [{ name: "SportMe" }],
  creator: "SportMe",
  publisher: "SportMe",
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/logo-512.png",
  },
  openGraph: {
    title: "SportMe",
    description,
    images: [
      {
        url: "https://www.sportme.ro/og-image.png",
        width: 1200,
        height: 630,
        alt: "SportMe",
      },
    ],
    url: "https://www.sportme.ro/",
    siteName: "SportMe",
    locale: languages.find(({ code }) => code === language)!.locale.replace("-", "_"),
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SportMe",
    description,
    images: ["https://www.sportme.ro/og-image.png"],
  },
  };
}

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#020915",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const bodyClassName = `${roboto.variable} antialiased`;
  const [language, visitorCountry] = await Promise.all([getServerLanguage(), getServerVisitorCountry()]);

  return (
    <html lang={language.toLowerCase()}>
      <head>
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" href="/logo-512.png" />
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="icon" href="/favicon.ico" />
        <meta name="msapplication-TileImage" content="/logo-512.png" />
        <Script id="sportme-consent-default" strategy="beforeInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            window['ga-disable-G-RLVDZPWDJL'] = true;
            function gtag(){dataLayer.push(arguments);}
            window.gtag = window.gtag || gtag;
            gtag('consent', 'default', {
              analytics_storage: 'denied',
              ad_storage: 'denied',
              ad_user_data: 'denied',
              ad_personalization: 'denied',
              wait_for_update: 500
            });
          `}
        </Script>
      </head>
      <body className={bodyClassName} style={{ fontFamily: 'var(--font-urbanist), ui-sans-serif, system-ui, sans-serif' }}>
        <GoogleAnalytics />
        <Providers initialLanguage={language} visitorCountry={visitorCountry}>
          <main className="min-h-screen">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
