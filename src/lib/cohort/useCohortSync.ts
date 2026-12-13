import { useEffect } from 'react';

import { subscribeRounds } from '../telemetry';
import { loadCohortSettings } from './config';
import { scheduleCohortSync, syncCohortNow } from './sync';

/** 在应用根部挂一次：启动时同步一次，每局结束后延迟同步。 */
export function useCohortSync(): void {
  useEffect(() => {
    let active = true;

    loadCohortSettings().then((settings) => {
      if (active && settings.enabled) {
        void syncCohortNow();
      }
    });

    const unsubscribe = subscribeRounds(() => {
      scheduleCohortSync();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
}
