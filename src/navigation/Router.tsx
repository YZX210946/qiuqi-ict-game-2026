import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { BackHandler } from 'react-native';

export type Route =
  | { name: 'home' }
  | { name: 'campaign' }
  | { name: 'game'; gameId: string }
  | { name: 'more' }
  | { name: 'settings' }
  | { name: 'analysis' };

interface RouterValue {
  route: Route;
  goHome: () => void;
  openCampaign: () => void;
  openGame: (gameId: string) => void;
  openMore: () => void;
  openSettings: () => void;
  openAnalysis: () => void;
}

const RouterContext = createContext<RouterValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<Route>({ name: 'home' });

  const goHome = useCallback(() => setRoute({ name: 'home' }), []);
  const openCampaign = useCallback(() => setRoute({ name: 'campaign' }), []);
  const openGame = useCallback((gameId: string) => setRoute({ name: 'game', gameId }), []);
  const openMore = useCallback(() => setRoute({ name: 'more' }), []);
  const openSettings = useCallback(() => setRoute({ name: 'settings' }), []);
  const openAnalysis = useCallback(() => setRoute({ name: 'analysis' }), []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (route.name === 'home') return false;
      goHome();
      return true;
    });
    return () => subscription.remove();
  }, [route.name, goHome]);

  const value = useMemo(
    () => ({ route, goHome, openCampaign, openGame, openMore, openSettings, openAnalysis }),
    [route, goHome, openCampaign, openGame, openMore, openSettings, openAnalysis],
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterValue {
  const value = useContext(RouterContext);
  if (!value) {
    throw new Error('useRouter must be used inside RouterProvider');
  }
  return value;
}
