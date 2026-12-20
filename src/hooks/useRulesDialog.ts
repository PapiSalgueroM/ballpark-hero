import { useRef, type KeyboardEvent } from 'react';
import { focusDialogOnMount } from '@/lib/dialogA11y';

// These short walkthroughs each have a close button and a play button.
// Leave the dialog itself focusable so long instructions open at the top.
export function useRulesDialog(setShowHelp: (open: boolean) => void) {
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    setShowHelp(false);
    trigger.current?.focus({ preventScroll: true });
  }
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.defaultPrevented) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') {
      const panel = e.currentTarget;
      const buttons = panel.querySelectorAll<HTMLButtonElement>('button:enabled');
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (first && (e.target === panel || e.target === (e.shiftKey ? first : last))) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    }
  }
  return { trigger, close, dialog: { tabIndex: -1, ref: focusDialogOnMount, onKeyDown } };
}
