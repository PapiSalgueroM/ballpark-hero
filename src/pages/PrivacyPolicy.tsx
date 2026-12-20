import { ANALYTICS_READY, openConsentChoices } from '@/lib/consentPreferences';
import { Link } from 'react-router-dom';
import { useSiteBack } from '@/hooks/useSiteBack';
import { ArrowLeft } from 'lucide-react';
import PageSeo from '@/components/seo/PageSeo';
import { REGIONAL_ANALYTICS_NOTICE } from '@/lib/cookieChoiceCopy';
import { RegionalAdChoices } from '@/components/legal/RegionalAdChoices';
import { OAUTH_PROVIDERS } from '@/lib/authProviders';

const PrivacyPolicy = () => {
  const goBack = useSiteBack();

  return (
    <main id="dukb-main" tabIndex={-1} className="min-h-screen bg-background text-foreground px-4 py-12 max-w-3xl mx-auto">
      <PageSeo title="Privacy Policy - DoUKnowBall" description="Privacy policy for DoUKnowBall sports trivia games." path="/privacy" />
      <button
        onClick={goBack}
        className="mb-6 inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>
      <h1 className="text-3xl font-bold mb-8">Privacy Policy</h1>

      <p className="text-sm text-muted-foreground mb-6">Last updated: December 3, 2026</p>

      <section className="space-y-6 text-sm leading-relaxed text-muted-foreground">
        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">1. Information We Collect</h2>
          <p>DoUKnowBall is completely free. There are no subscriptions, no paid features, and no in-app purchases, so we never collect or store payment information of any kind. You can also play every game without an account. If you choose to use certain features, here is what we collect:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li><strong>Local storage data:</strong> Game progress, scores, streaks, and preferences are stored in your browser's local storage on your own device and are not sent to our servers unless described below.</li>
            <li><strong>Account data (optional):</strong> You can create an account with an email address and password{OAUTH_PROVIDERS.google ? ', or sign in with Google' : ''}. If you do, we store your email address, display name or username, avatar (if you set one), and your game scores and streaks so we can show them back to you and on leaderboards. You never need an account to play.</li>
            <li><strong>Soccer Career account saves (optional).</strong> If you choose Save to account, we store that slot's career data, including the player name and history, so you can open it on another device. These copies are private to your account. You can remove a copy from Career saves or download it with your account data.</li>
            <li><strong>Gameplay and leaderboard data:</strong> Certain game modes submit gameplay data (e.g., number of clues used, final score, puzzle date) to our database. When you are not signed in, this data is not linked to your name or email. Each row does carry a display name: your profile name if you are signed in, or a random sports themed handle your browser generates and keeps in local storage (something like "IcyPoacher-42") so your scores stay yours on leaderboards. Clearing your browser's site data mints a fresh handle.</li>
            <li><strong>Grid selection data:</strong> In grid-based games, player name selections are stored to calculate rarity scores. This is not linked to your identity unless you are signed in.</li>
            <li><strong>Reported issues:</strong> If you use a Report button, we store the affected game if selected, the report category, the text you typed, the page and the date in Eastern Time. Your message includes any steps, expected result and frequency you choose to share. You can uncheck “Include game and browser details” to omit optional details and diagnostics. When checked, reports can include limited in-game details supplied by the game, such as its puzzle, mode, target, lineup, current screen, last game action, save warning, or last rejected answer. We record the report time in UTC. With that option checked and where space allows, reports also include timezone, your browser's user agent string (its name, version and operating system) and language, viewport size and screen pixel ratio, and the loaded build filename when available. If the option is checked and a game’s error screen is still open, we include the error type and, when available, the script filename, line and column. This diagnostic excludes the error message, full stack trace and your saved game. Each report also notes which Report button sent it (the game's own or the one in the footer) and whether the game details were shortened to fit. These small diagnostics help us reproduce the issue. The report payload does not automatically attach your account, email address, a screenshot, or whole browser storage. Leave out passwords and other personal or confidential information.</li>
          </ul>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">2. Cookies &amp; Local Storage</h2>
          <p>This site uses browser local storage to save your game progress, best scores, preferences, and UI state, and to remember your optional cookie choices. Local storage data stays on your device and is not transmitted to our servers except as described in Section 1.</p>
          <RegionalAdChoices />
          <p className="mt-2">{ANALYTICS_READY && REGIONAL_ANALYTICS_NOTICE} <strong>Accept all</strong> enables Advertising and available Google Analytics. <strong>Reject all</strong> turns off optional purposes. To allow Personalized ads, open Cookie choices in the footer, turn on the separate setting and select <strong>Save choices</strong>. That permission lasts 30 days. Renewing one purpose leaves the other permissions and their expiry dates unchanged. Lovable's basic visitor analytics continues under either choice, as described in Section 10. You can play the games with Advertising off.</p>
          <p className="mt-2">You can open <strong>Cookie choices</strong> here or in the footer without changing your saved setting. You can turn Advertising off and choose <strong>Save choices</strong>. Saving a withdrawal clears the relevant optional cookies our code can access on this site. We normally reload to stop scripts that are already loaded. If your choice cannot be saved or a game has unsaved progress, new advertising requests stay off and a notice asks you to refresh when it is safe. Your Google Analytics choice stays separate. This does not erase information already received by a provider or remove cookies controlled by another site or inaccessible to our code. You can also manage cookies and clear stored site data in your browser settings. For requests concerning data already collected, see Section 6.</p>
          <p className="mt-2">Read our <Link to="/cookie-policy" className="underline hover:text-foreground transition-colors">Cookie Policy</Link> for a focused guide to browser storage and changing your choices.</p>
          <button type="button" data-no-prerender="" onClick={event => openConsentChoices(event.currentTarget)}
            className="mt-2 inline-flex min-h-11 items-center rounded-md border border-border px-3 font-medium text-foreground underline hover:bg-muted focus-visible:outline-ring">
            Open Cookie choices
          </button>
          <p className="mt-2">Third-party services (such as Google AdSense) use cookies and similar technologies to serve ads. We request non-personalized ads by default. Those cookies are governed by the third party's own privacy policy, and Section 5 explains what they do.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">3. How We Use Data</h2>
          <p>We use the data described above to:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>Let you sign in, keep your scores and streaks, and show leaderboards and profiles</li>
            <li>Calculate rarity scores and community statistics for grid-based games</li>
            <li>Show ads to support the free games on this Site</li>
            <li>Understand aggregate site usage patterns and game popularity</li>
            <li>Review and fix reported wrong or outdated answers</li>
            <li>Improve game content, difficulty balancing, and user experience</li>
          </ul>
          <p className="mt-2"><strong>We do not sell your data.</strong> The third-party services described in Section 4 receive data to provide their services, such as hosting our database, handling reports or serving ads. Their own terms and privacy policies also apply.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">4. Third-Party Services</h2>
          <p>We use the following third-party services:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li><strong>Supabase:</strong> Our backend provider. It hosts our database and handles account sign-up and sign-in (email/password{OAUTH_PROVIDERS.google ? ' and Google sign-in' : ''}). Account data, scores, and streaks are stored here.</li>
            {OAUTH_PROVIDERS.google && (
              <li><strong>Google Sign-In:</strong> If you choose to sign in with Google, Google shares your name, email address, and profile picture with us to create your account. Google's own privacy policy applies to that sign-in process.</li>
            )}
            <li><strong>Google AdSense:</strong> The Site is set up to request Google AdSense ads when Advertising is on and you open an eligible public page. We request non-personalized ads by default. Google still uses cookies for things like frequency capping and fraud prevention. Section 5 has the full advertising disclosure and every opt-out link, including <a href="https://www.google.com/settings/ads" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">Google's Ads Settings</a>.</li>
            <li>
              <strong>Google Analytics:</strong>{' '}
              {ANALYTICS_READY ? (
                <>When it is on, Google Analytics 4 receives the public page address and title so we can count visits and see which games people use. We use the standard address for each page. The page views we send omit query strings, URL fragments and the referring page. Google uses a randomly assigned browser ID and cookies to tell browsers and visits apart. It receives details such as your browser, device model and screen resolution, and uses your IP address to estimate your location, which can include your city. You can turn Google Analytics off in Cookie choices in the footer. Read <a href="https://policies.google.com/technologies/partner-sites" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">how Google uses information from partner sites</a>.</>
              ) : 'Google Analytics 4 is currently paused while we check its collection settings. We do not load its tag, including when you choose Accept all. Cookie choices shows this paused status.'}{' '}
              Section 10 describes hosting-provider usage information and ordinary server logs.
            </li>
            <li><strong>Hosting (Lovable and ChatGPT Sites):</strong> We use Lovable and OpenAI's ChatGPT Sites to host versions of the Site. The hosting service for the address you visit serves its pages and assets and receives standard technical request data (such as your IP address and browser type) to deliver them.</li>
            <li><strong>Cloudflare security:</strong> Our hosting uses Cloudflare to help detect automated traffic and protect the Site. We use Cloudflare’s country code to select the regional advertising and analytics settings. The site keeps the regional result in memory and does not store your country or IP address for this check. Cloudflare receives technical request information and can set the __cf_bm security cookie. Cloudflare says this cookie uses encrypted bot-detection information, is generated separately for each site, and expires after 30 minutes of continuous inactivity. This is separate from optional Advertising and Analytics. See <a href="https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/#__cf_bm-cookie-for-cloudflare-bot-products" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">Cloudflare's cookie information</a>.</li>
            <li><strong>FormSubmit:</strong> When you use a Report button, the report is relayed to our inbox through FormSubmit, an email relay service. The relay receives the affected game if selected, the report category, the text you typed, the page and the date in Eastern Time. Your message includes any steps, expected result and frequency you choose to share. It receives limited in-game details only when included. The relay also receives the time in UTC and any optional browser diagnostics described in Section 1. We do not automatically attach your account, email address, a screenshot, or whole browser storage to the report. Steps you exclude are left out of the message.</li>
            <li><strong>AI services (Google Gemini):</strong> Some games send game content, such as typed answers, search text, categories, selected player and team details, lineups or formations, through our backend to Google's Gemini, either directly or through Lovable's AI gateway. These services support answer checks, player suggestions, lineup ratings and analysis, and fictional season stories. Player-suggestion features may send search text while you type. Anything you enter in these fields can be included, so do not enter personal or confidential information. Our backend and providers also receive technical request data to deliver these services. We do not use these game inputs to train a model of our own; provider processing and retention are governed by the terms and privacy practices applicable to that service. These game services are separate from our use of AI tools to help develop the Site.</li>
            <li><strong>FlagCDN:</strong> Some country flag images load from flagcdn.com. When your browser requests an image, the image provider receives standard request data, such as your IP address and browser information, to deliver it.</li>
            <li><strong>Fonts:</strong> The site serves its font files from douknowball.com. The hosting provider receives the same technical request information for those files as it does for other site assets.</li>
            <li><strong>Wikipedia (citation links, not a data processor):</strong> Some of our reference pages, such as the Champions League format history, cite Wikipedia and other public sources for facts and link to those pages so you can check the source yourself. Nothing about your visit is sent to Wikipedia, or to any other cited source, unless you click through to it, and if you do, that site's own privacy policy applies from that point.</li>
          </ul>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">5. Advertising and Your Choices</h2>
          <p>Advertising can help cover hosting costs and keep the games free. We request Google AdSense ads on eligible public pages, including games and sports hubs, when Advertising is on under the regional or saved setting described above. Google may not show an ad on every visit. Here is what using Google advertising means in practice:</p>
          <p className="mt-2">We request non-personalized ads by default. Google may use cookies and identifiers for frequency limits, measurement and fraud prevention. If you separately allow Personalized ads in Cookie choices, Google may also use information about your activity on this site and other sites to select ads for you.</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>Third party vendors, including Google, use cookies to serve ads based on a user's prior visits to this website or to other websites.</li>
            <li>Google's use of advertising cookies enables it and its partners to serve ads to you based on your visit to this site and/or other sites on the Internet.</li>
            <li>When Google serves an ad, it and its partners may use cookies, web beacons, IP addresses, and other identifiers to deliver, limit, measure, and protect advertising.</li>
            <li>You may opt out of personalized advertising by visiting <a href="https://www.google.com/settings/ads" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">Google's Ads Settings</a>.</li>
            <li>Other third party vendors and ad networks may also serve ads on this site. You can opt out of some of these vendors' use of cookies for personalized advertising by visiting <a href="https://www.aboutads.info/choices" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">www.aboutads.info/choices</a>, and in the European Union at <a href="https://www.youronlinechoices.eu" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">www.youronlinechoices.eu</a>.</li>
            <li>See <a href="https://policies.google.com/technologies/partner-sites" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">how Google uses information from partner sites</a>.</li>
          </ul>
          {ANALYTICS_READY && <p className="mt-2">When Google Analytics and AdSense are both active, Google can match ad impressions and clicks to Analytics events using a code for each event. We use these reports to see how ads perform and what the site earns. Read <a href="https://support.google.com/analytics/answer/13610380" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">how Google links Analytics and AdSense reports</a>.</p>}
          <p className="mt-2">In the EEA, the UK and Switzerland, Google’s consent message can load before permission. There we request ads only after the message confirms permission. Google must also confirm your separate permission for personalized ads. Turn off Personalized ads in Cookie choices to request non-personalized ads on future requests. Turning off Advertising stops ad requests. {ANALYTICS_READY ? 'Google Analytics has its own setting.' : 'Google Analytics 4 is paused.'} Advertising and personalization stay off when your browser exposes Global Privacy Control to the site.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">6. Data Retention, Access &amp; Deletion</h2>
          <p>Sign in and open <Link to="/profile" className="underline hover:text-foreground transition-colors">your profile</Link> for an account-data download or an account-deletion request. The download covers account details, preferences, scores, votes and account-linked saves included in the tool, including our account-score backup. Deletion requires your current password. Accounts with admin access, protected sign-in or uploaded files need a manual check. Browser-only saves, reports, inbox copies, server logs and provider backups need separate handling; contact us about access, corrections or deletion of those records. Deleting an account does not automatically erase every historical record held by a provider.</p>
          <p>Local storage data is retained on your device until you clear it. If you have an account, we keep your account data, scores, and streaks until you ask us to delete them. You can request deletion from your profile or by email: write to us at the address below and we will permanently delete your account and the data linked to it within 30 days. Guest gameplay can remain as individual score or leaderboard records under the browser's persistent sports-themed handle and can also be used for statistics. Contact us with the relevant game details if you want us to review a guest record; a matching display name alone does not establish ownership.</p>
          <p className="mt-2">You have the right to ask what data we have about you, correct it, or have it deleted. To do this, or for any privacy question, contact us at <a href="mailto:douknowball1@gmail.com" className="underline hover:text-foreground transition-colors">douknowball1@gmail.com</a> and we will respond within 30 days.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">7. Children's Privacy</h2>
          <p>DoUKnowBall is intended for a general audience. You can play without creating an account, but playing signed out does not mean that no data is processed. Hosting services receive technical request data, and some games submit the gameplay data described above.</p>
          <p className="mt-2">Accounts are optional and require you to be at least 13. If you are under 13, do not create an account or submit personal information through game answers, reports or other forms. A parent's involvement does not create an exception to the account age requirement. If you believe a child under 13 has created an account or submitted personal information, contact <a href="mailto:douknowball1@gmail.com" className="underline hover:text-foreground transition-colors">douknowball1@gmail.com</a> so we can review and address it, including deleting the information as required.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">8. Your Rights</h2>
          <p className="mb-2">In supported US states, Google can show a <strong>Do Not Sell or Share My Personal Information</strong> link for its advertising choices. You can turn off site advertising through Cookie choices wherever you live.</p>
          <p>Wherever you live, you can ask us what data we hold about you, ask us to correct it, or ask us to delete it, by emailing <a href="mailto:douknowball1@gmail.com" className="underline hover:text-foreground transition-colors">douknowball1@gmail.com</a>. We answer within 30 days and we do not charge for it.</p>
          <p className="mt-2"><strong>Where the EU General Data Protection Regulation (GDPR), the UK GDPR or Swiss data protection law applies,</strong> you may also have rights to restrict or object to processing, receive a portable copy of your data, withdraw consent and complain to your local data protection authority. You can withdraw advertising consent at any time in Cookie choices. Where these laws apply, we rely on consent for optional advertising technologies, performance of a contract for account services where applicable, and legitimate interests in operating and securing the site where that basis is appropriate. For details on EU rights, see the <a href="https://commission.europa.eu/law/law-topic/data-protection/information-individuals_en" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">European Commission guide to GDPR rights</a>.</p>
          <p className="mt-2"><strong>California residents:</strong> Where the California Consumer Privacy Act (CCPA) applies, you can ask to know what personal information is collected, used, disclosed, sold or shared, ask to correct or delete it, and exercise your rights without unlawful discrimination. Where applicable, you can also opt out of sale or sharing for cross-context behavioral advertising and limit certain uses of sensitive personal information. To submit a request, email the address above.</p>
          <p className="mt-2">If you enable Personalized ads, Google's use of data to select ads across sites may be considered sharing under applicable privacy law. In the US, select <strong>Do Not Sell or Share My Personal Information</strong> in the footer to turn off site advertising. You can also select <strong>Reject all</strong> or turn off Advertising or Personalized ads and select <strong>Save choices</strong> in Cookie choices. If your browser exposes a Global Privacy Control signal to the site, we keep Advertising, Personalized ads and Google Analytics off. Learn more from the <a href="https://www.cppa.ca.gov/faq.html" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">California Privacy Protection Agency guide</a>.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">9. Security and Where Your Data Lives</h2>
          <p>Account data is stored by Supabase and protected by its security controls, and it travels between your browser and our servers over an encrypted connection. Stored account passwords are hashed; the stored hash is not a readable copy of your password. For an account-deletion request, our backend briefly receives the current password you enter and passes it to our authentication provider to confirm it. Our account-privacy function does not store or log that password. Our service providers may process data on servers in the United States and in other countries, and each of them publishes its own privacy commitments (see Section 4). No website can promise perfect security, so please use a password you do not use anywhere else.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">10. Server Logs and Analytics</h2>
          <p>Like any website, our host receives standard technical data with every request: your IP address, browser type, the page you asked for and the time. It is used to deliver the pages and to keep the Site working, and it is kept for as long as our host keeps its ordinary server logs.</p>
          <p className="mt-2">Lovable provides visitor analytics on douknowball.com. It measures visits, pages viewed, traffic sources, approximate country, device and browser type, engagement time, page performance, and browser errors. It continues to measure these basics after Reject all. We send Lovable a consent setting that keeps click tracking and optional app events off. Lovable says its visitor analytics uses no cookies or browser storage, keeps detailed visit data for 90 days, and keeps visit summaries and daily page-view totals for one year. {ANALYTICS_READY ? 'The Google Analytics choice controls Google page views separately.' : 'Google Analytics 4 stays paused even when Advertising is on.'}</p>
          <p className="mt-2">Google and the companies it uses to provide {ANALYTICS_READY ? 'Analytics and AdSense' : 'AdSense'} may process information collected through those services outside the country where you live. Read <a href="https://policies.google.com/privacy/frameworks" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">Google’s information on international data transfers</a>.</p>
          {ANALYTICS_READY && <p className="mt-2">Our account settings let Google use combined Analytics data from many sites for things like benchmarking. They also let Google access account data for support and recommendations. See <a href="https://support.google.com/analytics/answer/1011397" className="underline hover:text-foreground transition-colors" target="_blank" rel="noopener noreferrer">Google’s Analytics data sharing guide</a>.</p>}
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">11. Changes to This Policy</h2>
          <p>We may update this privacy policy from time to time. Any changes will be reflected on this page with an updated revision date.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-foreground mb-2">12. Contact</h2>
          <p>DoUKnowBall is operated by Anthony Salguero, an individual. If you have any questions about this privacy policy, want to request access to or deletion of your data, or have a general concern, please contact us at <a href="mailto:douknowball1@gmail.com" className="underline hover:text-foreground transition-colors">douknowball1@gmail.com</a>. For issues with a specific question or answer in a game, you can also use the "Report" button on that game.</p>
        </div>
      </section>
    </main>
  );
};

export default PrivacyPolicy;
