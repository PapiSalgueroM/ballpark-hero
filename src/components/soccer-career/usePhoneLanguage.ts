import { useEffect, useState } from 'react';
import type { ContactId } from '@/lib/soccerPhone';

const key = 'dukb-phone-language';
const original = (text: string) => text;
const readPreference = () => {
  try { return localStorage.getItem(key) === 'pt-BR'; } catch { return false; }
};

// Nothing is stored on mount. A failed locale fetch keeps every phone action
// usable in English. A failed preference write only affects future visits.
export function usePhoneLanguage() {
  const [requested, setRequested] = useState(readPreference);
  const [catalog, setCatalog] = useState<typeof import('./phonePortuguese')>();
  const [warning, setWarning] = useState<'load' | 'save'>();
  const [remember, setRemember] = useState(false);
  useEffect(() => {
    if (!requested || catalog) return;
    let active = true;
    import('./phonePortuguese').then(module => {
      if (active) setCatalog(module);
    }).catch(() => {
      if (!active) return;
      setRemember(false);
      setRequested(false);
      setWarning('load');
    });
    return () => { active = false; };
  }, [requested, catalog]);

  const busy = requested && !catalog;
  useEffect(() => {
    if (!remember || busy) return;
    const language = requested ? 'pt-BR' : 'en';
    try {
      localStorage.setItem(key, language);
      if (localStorage.getItem(key) !== language) setWarning('save');
    } catch { setWarning('save'); }
    setRemember(false);
  }, [remember, busy, requested]);

  const pt = requested && !!catalog;
  const translate = pt ? catalog.portuguese : original;
  function contact(id: ContactId, name: string) {
    if (!pt || (id === 'rival' && name !== 'Rival')) return name;
    if (id === 'natcoach' && name.endsWith(' manager')) return 'Técnico da seleção · ' + name.slice(0, -8);
    return translate(name);
  }
  return {
    pt, translate, contact, busy,
    warning: warning === 'load' ? 'Não foi possível carregar. Tente de novo.'
      : warning === 'save' ? (pt ? 'Idioma só nesta sessão.' : 'Language changed for this visit only.') : '',
    toggle() {
      if (busy) return;
      setWarning(undefined);
      setRemember(true);
      setRequested(!requested);
    },
  };
}

export type PhoneLanguage = ReturnType<typeof usePhoneLanguage>;
