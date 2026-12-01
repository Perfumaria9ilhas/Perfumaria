import "./storefront.css";
import "./editorial.css";
import { FavoritesProvider } from "@/components/providers/favorites-provider";
import { CookieConsentProvider } from "@/components/consent/cookie-consent-provider";
import { FloatingWhatsApp } from "@/components/layout/floating-whatsapp";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { getCurrentCustomer } from "@/lib/auth";
import { getSocialLinks, getStoreSettings } from "@/lib/store-settings";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, socialLinks, currentCustomer] = await Promise.all([
    getStoreSettings(),
    getSocialLinks(),
    getCurrentCustomer(),
  ]);

  return (
    <CookieConsentProvider metaPixelId={process.env.META_PIXEL_ID}>
      <FavoritesProvider key={currentCustomer?.id ?? "guest"} accountId={currentCustomer?.id ?? null}><div className="public-site min-h-screen min-w-0 max-w-full overflow-x-clip">
        <SiteHeader
          settings={settings}
          socialLinks={socialLinks}
          currentCustomer={currentCustomer}
        />
        <main className="min-w-0 max-w-full">{children}</main>
        <SiteFooter settings={settings} socialLinks={socialLinks} />
        <FloatingWhatsApp />
      </div></FavoritesProvider>
    </CookieConsentProvider>
  );
}
