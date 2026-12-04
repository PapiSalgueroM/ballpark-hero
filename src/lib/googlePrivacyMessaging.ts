import { hasBlockingAdModal, isPublicAdContent, isPublicPrivacyMessagingContent } from '@/components/ads/publicAdEligibility';
import { getAdvertisingRegion } from '@/lib/advertisingRegion';
import { canRequestGoogleAds, mayUseRegionalDefault } from '@/lib/consentPreferences';
import { watchEuropeanAdConsent } from '@/lib/europeanAdConsent';

const recoveryPages = new Set(['/', '/about', '/whats-new', '/soccer', '/pro-basketball']);
const canShowRecovery = () => recoveryPages.has(location.pathname) && !location.search && !location.hash
  && isPublicAdContent() && canRequestGoogleAds();
const messagingTag = 'https://fundingchoicesmessages.google.com/i/pub-2929318086316376?ers=1';
type Message = { proceed: (allowed: boolean, types?: string[]) => void };

export function prepareGooglePrivacyMessaging(): void {
  if (!isPublicPrivacyMessagingContent() || hasBlockingAdModal() || !mayUseRegionalDefault()) return;
  const europe = getAdvertisingRegion() === 'europe';
  if (!europe && !canRequestGoogleAds()) return;
  const provider = window as Window & {
    googlefc?: { MessageTypeEnum?: { AD_BLOCKING?: string }; controlledMessagingFunction?: (message: Message) => void };
  };
  const fc = provider.googlefc ??= {};
  // Only suppress the recovery message. The certified European CMP must still be able to ask.
  fc.controlledMessagingFunction ??= message => {
    if (!isPublicPrivacyMessagingContent() || !mayUseRegionalDefault()) message.proceed(false);
    else if (canShowRecovery()) message.proceed(true);
    else if (fc.MessageTypeEnum?.AD_BLOCKING !== undefined) message.proceed(false, [fc.MessageTypeEnum.AD_BLOCKING]);
    else message.proceed(getAdvertisingRegion() === 'europe');
  };
  if (europe) watchEuropeanAdConsent();
  if ((!europe && !canShowRecovery()) || window.top !== window || document.querySelector('script[data-dukb-privacy-messaging]')) return;
  const script = document.createElement('script');
  script.dataset.dukbPrivacyMessaging = '';
  script.async = true;
  script.src = messagingTag;
  document.head.appendChild(script);
  if (!('googlefcPresent' in window.frames)) {
    const present = document.createElement('iframe');
    present.name = 'googlefcPresent';
    present.title = 'Google privacy messaging';
    present.hidden = true;
    present.style.cssText = 'display:none;width:0;height:0;border:0;';
    document.body.appendChild(present);
  }
}
