import { useCallback, useEffect, useRef, useState } from 'react';

export function useIdleDim(seconds: number, paused: boolean): {
  dimmed: boolean;
  dimNow: () => void;
  wake: () => void;
} {
  const [dimmed, setDimmed] = useState(false);
  const dimmedRef = useRef(false);
  const pausedRef = useRef(paused);
  const secondsRef = useRef(seconds);
  const timer = useRef<number | null>(null);
  pausedRef.current = paused;
  secondsRef.current = seconds;

  const clearTimer = () => {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
  };

  const schedule = useCallback(() => {
    clearTimer();
    if (pausedRef.current || secondsRef.current <= 0 || dimmedRef.current) return;
    timer.current = window.setTimeout(() => {
      dimmedRef.current = true;
      setDimmed(true);
    }, secondsRef.current * 1000);
  }, []);

  const wake = useCallback(() => {
    dimmedRef.current = false;
    setDimmed(false);
    schedule();
  }, [schedule]);

  const dimNow = useCallback(() => {
    clearTimer();
    dimmedRef.current = true;
    setDimmed(true);
  }, []);

  useEffect(() => {
    if (paused || seconds <= 0) {
      clearTimer();
      dimmedRef.current = false;
      setDimmed(false);
      return;
    }
    schedule();
    return clearTimer;
  }, [paused, seconds, schedule]);

  useEffect(() => {
    const onKey = () => {
      if (dimmedRef.current) wake();
      else schedule();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('[data-dim-toggle]')) return;
      if (!dimmedRef.current) {
        schedule();
        return;
      }
      event.preventDefault();
      wake();
      const blockClick = (click: Event) => {
        click.preventDefault();
        click.stopPropagation();
        window.removeEventListener('click', blockClick, true);
      };
      window.addEventListener('click', blockClick, true);
      window.setTimeout(() => window.removeEventListener('click', blockClick, true), 500);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer, true);
    };
  }, [schedule, wake]);

  return { dimmed, dimNow, wake };
}
