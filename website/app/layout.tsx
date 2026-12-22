import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { searchOrigin, socialImage } from "@/lib/seo";
import { PRICE_MYR } from "@/lib/domain";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(searchOrigin),
  title: {
    default: "JPJePlate Johor Bahru | eplate.my",
    template: "%s"
  },
  description: `Order a JPJePlate for your electric car online and have it fitted in Johor Bahru. RM${PRICE_MYR} per car, installed.`,
  openGraph: {
    siteName: "eplate.my",
    locale: "en_MY",
    type: "website",
    images: [socialImage]
  },
  twitter: { card: "summary_large_image", images: [socialImage.url] },
  ...(process.env.APP_ENV === "sandbox" ? { robots: { index: false, follow: false } } : {}),
  icons: {
    icon: "/favicon.svg",
    apple: "/apple-touch-icon.png"
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-MY">
      <body>
        <Nav />
        {process.env.APP_ENV === 'sandbox' && <aside role="status" style={{ padding: '16px', background: '#fff3cd', color: '#332701', textAlign: 'center' }}><strong>SANDBOX — test orders only.</strong> No real payments or installation bookings. Use sample documents only.</aside>}
        {children}
        <Footer />
      </body>
    </html>
  );
}
