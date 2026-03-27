/**
 * useRadio — subscribes to RadioService state snapshots.
 * init() is idempotent — safe to call on every mount.
 * Returns unsubscribe from useEffect cleanup so no listeners leak.
 */
import { useEffect, useState } from 'react';
import { RadioService, type RadioSnapshot } from '../services/RadioService';

export function useRadio() {
  const [snap, setSnap] = useState<RadioSnapshot>(() => RadioService.getSnapshot());

  useEffect(() => {
    const unsub = RadioService.subscribe(() => setSnap(RadioService.getSnapshot()));
    return unsub;
  }, []);

  return {
    ...snap,
    play: RadioService.play,
    pause: RadioService.pause,
    skipNext: RadioService.skipNext,
    skipBack: RadioService.skipBack,
    setVolume: RadioService.setVolume,
  };
}
