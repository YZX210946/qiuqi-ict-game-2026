import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * 极简的本地键值存储封装。
 * 所有读写都吞掉异常：即使存储不可用，游戏本身也不应崩溃。
 */
export async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 本地存储失败时静默降级，不影响本次游玩。
  }
}
