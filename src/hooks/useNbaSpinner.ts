import { useEffect, useRef, useState } from 'react';

export function useNbaSpinner(isSpinning: boolean, duration: number, labelCount: number, onFinish: () => void) {
  const [displayIndex, setDisplayIndex] = useState(0);
  const [settled, setSettled] = useState(!isSpinning);
  const finish = useRef(onFinish);

  useEffect(() => { finish.current = onFinish; }, [onFinish]);

  useEffect(() => {
    if (!isSpinning) {
      setSettled(true);
      return;
    }
    setSettled(false);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const started = performance.now();
    let animation: number | undefined;
    const advance = () => {
      const elapsed = performance.now() - started;
      if (elapsed >= duration) return;
      setDisplayIndex(index => (index + 1) % labelCount);
      animation = window.setTimeout(advance, 60 + (elapsed / duration) * 300);
    };
    if (!reduced) animation = window.setTimeout(advance, 60);
    const deadline = window.setTimeout(() => {
      clearTimeout(animation);
      setSettled(true);
      finish.current();
    }, reduced ? 0 : duration);
    return () => {
      clearTimeout(animation);
      clearTimeout(deadline);
    };
  }, [isSpinning, duration, labelCount]);

  return { displayIndex, settled };
}
