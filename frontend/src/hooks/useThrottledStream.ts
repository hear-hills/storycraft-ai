// frontend/src/hooks/useThrottledStream.ts

import { useState, useCallback, useRef } from 'react';

export function useThrottledStream(throttleMs: number = 16) {
  const [displayContent, setDisplayContent] = useState('');
  const fullContentRef = useRef('');
  const lastUpdateRef = useRef(0);
  const rafRef = useRef<number>();

  const appendContent = useCallback((newChunk: string) => {
    fullContentRef.current += newChunk;

    const now = Date.now();
    if (now - lastUpdateRef.current >= throttleMs) {
      setDisplayContent(fullContentRef.current);
      lastUpdateRef.current = now;
    } else if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(() => {
        setDisplayContent(fullContentRef.current);
        lastUpdateRef.current = Date.now();
        rafRef.current = undefined;
      });
    }
  }, [throttleMs]);

  const resetContent = useCallback(() => {
    fullContentRef.current = '';
    setDisplayContent('');
    lastUpdateRef.current = 0;
  }, []);

  const forceUpdate = useCallback(() => {
    setDisplayContent(fullContentRef.current);
  }, []);

  return {
    displayContent,
    appendContent,
    resetContent,
    forceUpdate,
  };
}