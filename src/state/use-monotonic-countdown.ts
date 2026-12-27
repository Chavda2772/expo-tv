import { useEffect, useState } from 'react';

import { computeRemainingSeconds, estimateServerNowMs, monotonicNow } from '../core/session-engine';
import type { SessionEngineState } from '../types';

export interface CountdownSnapshot {
  remainingSeconds: number | null;
  serverNowMs: number;
  progress: number;
}

function calculateSnapshot(state: SessionEngineState): CountdownSnapshot {
  const mono = monotonicNow();
  const remainingSeconds = computeRemainingSeconds(state, mono);
  const serverNowMs = estimateServerNowMs(state, mono) ?? Date.now();

  let progress = 0;
  if (
    remainingSeconds !== null &&
    state.totalDurationSeconds !== null &&
    state.totalDurationSeconds > 0
  ) {
    progress = Math.max(0, Math.min(1, remainingSeconds / state.totalDurationSeconds));
  }

  return { remainingSeconds, serverNowMs, progress };
}

/**
 * Ticks locally using monotonic elapsed time anchored to the latest authoritative serverTime.
 * Requires zero per-second Socket.IO events.
 */
export function useMonotonicCountdown(state: SessionEngineState): CountdownSnapshot {
  const [snapshot, setSnapshot] = useState<CountdownSnapshot>(() => calculateSnapshot(state));

  useEffect(() => {
    const immediate = setTimeout(() => {
      setSnapshot(calculateSnapshot(state));
    }, 0);
    const intervalMs = state.session?.status === 'ACTIVE' ? 250 : 1_000;
    const timer = setInterval(() => {
      setSnapshot(calculateSnapshot(state));
    }, intervalMs);
    return () => {
      clearTimeout(immediate);
      clearInterval(timer);
    };
  }, [state]);

  return snapshot;
}
