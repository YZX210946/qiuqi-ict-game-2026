import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAudioPlayer } from 'expo-audio';

import { loadSoundPreference, saveSoundPreference } from './recordStore';

type Player = ReturnType<typeof useAudioPlayer>;

interface SoundValue {
  enabled: boolean;
  toggleSound: () => void;
  playTap: () => void;
  playPress: () => void;
  playSuccess: () => void;
  playWin: () => void;
}

const SoundContext = createContext<SoundValue | null>(null);

/**
 * 全局声音偏好与三种短音效。
 * 静音、音频不可用或不支持播放时全部静默降级。
 */
export function SoundProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(true);
  const enabledRef = useRef(true);

  const tapPlayer = useAudioPlayer(require('../../assets/sounds/tap.wav'));
  const pressPlayer = useAudioPlayer(require('../../assets/sounds/press.wav'));
  const successPlayer = useAudioPlayer(require('../../assets/sounds/success.wav'));
  const winPlayer = useAudioPlayer(require('../../assets/sounds/win.wav'));

  useEffect(() => {
    let active = true;
    loadSoundPreference().then((value) => {
      if (!active) return;
      enabledRef.current = value;
      setEnabled(value);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    tapPlayer.volume = 0.4;
    pressPlayer.volume = 0.5;
    successPlayer.volume = 0.45;
    winPlayer.volume = 0.5;
  }, [tapPlayer, pressPlayer, successPlayer, winPlayer]);

  const trigger = useCallback((player: Player) => {
    if (!enabledRef.current) return;
    try {
      void player
        .seekTo(0)
        .then(() => player.play())
        .catch(() => undefined);
    } catch {
      // 某些平台或浏览器策略下无法播放，保持安静即可。
    }
  }, []);

  const playTap = useCallback(() => trigger(tapPlayer), [tapPlayer, trigger]);
  const playPress = useCallback(() => trigger(pressPlayer), [pressPlayer, trigger]);
  const playSuccess = useCallback(() => trigger(successPlayer), [successPlayer, trigger]);
  const playWin = useCallback(() => trigger(winPlayer), [winPlayer, trigger]);

  const toggleSound = useCallback(() => {
    const next = !enabledRef.current;
    enabledRef.current = next;
    setEnabled(next);
    void saveSoundPreference(next);
    if (next) trigger(tapPlayer);
  }, [tapPlayer, trigger]);

  const value = useMemo(
    () => ({ enabled, toggleSound, playTap, playPress, playSuccess, playWin }),
    [enabled, toggleSound, playTap, playPress, playSuccess, playWin],
  );

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundValue {
  const value = useContext(SoundContext);
  if (!value) throw new Error('useSound must be used inside SoundProvider');
  return value;
}
