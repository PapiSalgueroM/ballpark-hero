import { useEffect, useRef, useState } from 'react';
import { loadPublicAdPublisher } from '@/lib/consentedScripts';
import { useLocation } from 'react-router-dom';
import { normalizeRoutePath } from '@/lib/routePath';
import AdBanner, { AD_CONTROL_GAP_PX } from './AdBanner';
import { usePublicAdEligibility } from './usePublicAdEligibility';
import styles from './PublicFooterAd.module.css';

const hubPostContentPaths = new Set(['/soccer', '/pro-basketball', '/pro-football']);

export function PublicFooterAd({ afterHubContent = false }: { afterHubContent?: boolean }) {
  const { pathname } = useLocation();
  const path = normalizeRoutePath(pathname);
  if (hubPostContentPaths.has(path) !== afterHubContent) return null;
  return <EligibleEndAd key={path} afterHubContent={afterHubContent} />;
}

function EligibleEndAd({ afterHubContent }: { afterHubContent: boolean }) {
  const eligible = usePublicAdEligibility('(min-width: 320px)', loadPublicAdPublisher);
  return eligible ? <EndAd afterHubContent={afterHubContent} /> : null;
}

function EndAd({ afterHubContent }: { afterHubContent: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(!afterHubContent);
  useEffect(() => {
    if (near || !host.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        setNear(true);
      }
    }, { rootMargin: '300px 0px' });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [near]);

  if (afterHubContent && typeof IntersectionObserver === 'undefined') return null;
  return (
    <div ref={host} data-public-footer-ad="" data-hub-post-content-ad={afterHubContent ? '' : undefined}
      data-awaiting-viewport={near ? undefined : ''} data-no-prerender=""
      className={`mx-auto w-full max-w-[728px] ${afterHubContent ? styles.hubEnd : 'empty:hidden'}`}
      style={afterHubContent ? { paddingTop: near ? undefined : AD_CONTROL_GAP_PX, paddingBottom: AD_CONTROL_GAP_PX } : undefined}>
      {near && <AdBanner placement="public-footer" slot="7540487748" format="horizontal" className="w-full" />}
    </div>
  );
}
