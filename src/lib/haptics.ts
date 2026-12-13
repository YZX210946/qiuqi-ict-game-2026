import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

type VibrateNavigator = {
  vibrate?: (pattern: number | number[]) => boolean;
};

/**
 * Web 端直接调用 Vibration API；iOS Safari 没有该 API，尝试用原生 switch
 * 控件的系统触感作为兜底。仍不支持时保持安静，不影响操作。
 */
function isIOSBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

function iosSwitchPulse(): void {
  if (typeof document === 'undefined' || !document.body) return;
  try {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText =
      'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0.01;pointer-events:none;';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.style.cssText = 'width:1px;height:1px;';
    label.appendChild(input);
    document.body.appendChild(label);
    input.click();
    window.setTimeout(() => {
      label.remove();
    }, 150);
  } catch {
    // 某些浏览器会禁用该行为，忽略即可。
  }
}

function webVibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined') {
    const vibrate = (navigator as unknown as VibrateNavigator).vibrate;
    if (typeof vibrate === 'function') {
      try {
        const accepted = vibrate.call(navigator, pattern);
        if (accepted !== false) return;
      } catch {
        // 继续尝试 iOS 兜底。
      }
    }
  }
  if (isIOSBrowser()) iosSwitchPulse();
}

function fire(native: () => Promise<void>, webPattern: number | number[]): void {
  if (Platform.OS === 'web') {
    webVibrate(webPattern);
    return;
  }
  native().catch(() => undefined);
}

/** 轻触反馈：普通按钮点击。 */
export function tapFeedback(): void {
  fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), [12]);
}

/** 完成/答对时的反馈。 */
export function successFeedback(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), [18, 40, 18]);
}

/** 答错时的提醒。 */
export function warnFeedback(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning), [30, 60, 30]);
}

/** 数织填黑：稍重的一下。 */
export function fillFeedback(): void {
  fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), [22]);
}

/** 数织标记：轻触。 */
export function markFeedback(): void {
  fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), [12]);
}

/** 数织清除：更轻微的选择感。 */
export function clearFeedback(): void {
  fire(() => Haptics.selectionAsync(), [8]);
}
