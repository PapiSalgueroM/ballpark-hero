import { ANALYTICS_READY, openConsentChoices } from '@/lib/consentPreferences';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import PageSeo from '@/components/seo/PageSeo';
import { REGIONAL_ANALYTICS_NOTICE } from '@/lib/cookieChoiceCopy';
import { RegionalAdChoices } from '@/components/legal/RegionalAdChoices';

const CookiePolicy = () => {
  return (
    <main id="dukb-main" tabIndex={-1} className="min-h-screen bg-background text-foreground px-4 py-12 max-w-3xl mx-auto">
      <PageSeo
        title="Cookie Policy - DoUKnowBall"
        description="How DoUKnowBall uses cookies and browser storage, what Lovable measures, and how to change Advertising and Google Analytics choices."
        path="/cookie-policy"
      />
      <Link to="/" className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-full px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="w-4 h-4" />
        Back to games
      </Link>
      <h1 className="text-3xl font-bold mb-8">Cookie Policy</h1>

      <p className="text-sm text-muted-foreground mb-6">Last updated: December 3, 2026</p>

      <section className="space-y-6 text-sm leading-relaxed text-muted-foreground">
        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">Cookies and storage</h2>
          <p>DoUKnowBall uses browser storage for game progress, scores, streaks, settings and your cookie choices. Account features also use our sign-in service. Some gameplay data is sent to our database as explained in the <Link to="/privacy" className="underline hover:text-foreground transition-colors">Privacy Policy</Link>. You can play without an account and with optional advertising off.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">Your choices</h2>
          <RegionalAdChoices />
          <p className="mt-2">{ANALYTICS_READY && REGIONAL_ANALYTICS_NOTICE} Reject all turns off optional purposes. Accept all enables Advertising and available Google Analytics. To allow Personalized ads for 30 days, use the separate setting in Cookie choices and select Save choices. Renewing any of these permissions leaves the others unchanged. Game saves and provider records have their own retention periods.</p>
          <p className="mt-2">To determine which regional settings apply, our browser reads the country code from Cloudflare on this site. It keeps the regional settings in memory for this visit. We do not save the country or IP address for this check.</p>
          <p className="mt-2">{ANALYTICS_READY
            ? 'To stop Google Analytics, open Cookie choices here or in the footer, turn Google Analytics off and save.'
            : 'Google Analytics is paused. Cookie choices shows its current status.'} Opening the settings does not change your saved choice.</p>
          <button type="button" data-no-prerender="" onClick={event => openConsentChoices(event.currentTarget)}
            className="mt-2 inline-flex min-h-11 items-center rounded-md border border-border px-3 font-medium text-foreground underline hover:bg-muted focus-visible:outline-ring">
            Open Cookie choices
          </button>
        </div>

        {ANALYTICS_READY && (
          <div>
            <h2 className="text-lg font-semibold text-foreground mb-2">Google Analytics cookies</h2>
            <p>When Google Analytics is on, the <strong>_ga</strong> cookie holds a randomly assigned browser ID. A separate cookie with a name that starts with <strong>_ga_</strong> stores information about your visit. See <a href="https://support.google.com/analytics/answer/11397207" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">Google’s Analytics cookie guide</a> for cookie expiry details.</p>
          </div>
        )}

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">Advertising</h2>
          <p>Ads help pay for the free games. When Advertising is on, the site can request Google AdSense ads on eligible public pages, including games and sports hubs. Google may not show an ad on every visit. We request non-personalized ads by default. These may still use cookies and identifiers for delivery, frequency limits, measurement and fraud prevention. If you allow Personalized ads, Google may use information about your activity to select ads. Where Google's European consent message applies, Google must confirm that permission too. See the <Link to="/privacy" className="underline hover:text-foreground transition-colors">Privacy Policy</Link>'s advertising section and <a href="https://policies.google.com/technologies/partner-sites" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">Google's linked privacy information</a> for more detail.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">Turning advertising off</h2>
          <p className="mb-2">If Google's European consent message applies and has loaded, reopen Cookie choices in the footer and select <strong>Review Google’s European ad consent</strong> to change your answer to Google. You can also turn off site advertising in Cookie choices.</p>
          <p className="mb-2">In supported US states, Google can also show a <strong>Do Not Sell or Share My Personal Information</strong> link for its advertising choices.</p>
          <p>Open Cookie choices, turn Advertising off and choose Save choices. We stop new advertising requests and clear matching advertising cookies our code can access. Your Google Analytics choice stays separate. We normally reload to stop already-loaded scripts. If your choice cannot be saved or a game has unsaved progress, a notice asks you to refresh when it is safe; already-loaded code may continue until then.</p>
          <p className="mt-2">Withdrawal does not erase information already received by a provider or remove cookies on another site or outside our code's access.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">Browser controls and other requests</h2>
          <p>You can also clear cookies and stored site data in your browser settings. This can remove local career saves, preferences and your guest handle. Clearing local data does not by itself delete database or provider records.</p>
          <p className="mt-2">Lovable still measures basic visits, engagement, performance, and browser errors after Reject all. Lovable says this measurement uses no cookies or browser storage. Click tracking and optional app events are off. Hosting logs and other technical requests are described in the <Link to="/privacy" className="underline hover:text-foreground transition-colors">Privacy Policy</Link>.</p>
          <p className="mt-2">Cloudflare helps protect our hosted site from automated traffic. It can set a security cookie called <strong>__cf_bm</strong>. Cloudflare says the cookie holds encrypted bot-detection information and expires after 30 minutes of continuous inactivity. It is separate from optional Advertising and Analytics. See <a href="https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/#__cf_bm-cookie-for-cloudflare-bot-products" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">Cloudflare's cookie information</a>.</p>
          <p className="mt-2">For privacy or deletion requests, use the contact details and rights process in the <Link to="/privacy" className="underline hover:text-foreground transition-colors">Privacy Policy</Link>.</p>
        </div>
      </section>
    </main>
  );
};

export default CookiePolicy;
