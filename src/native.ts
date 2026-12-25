/**
 * Phone-app extras for Android: safe saving, the Back button, gentle vibration,
 * pausing in the background, sharing feedback and status-bar colours.
 * In a normal browser all of this quietly does nothing, so the web version still works.
 */
import { App as CapApp } from '@capacitor/app';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';
import { Share } from '@capacitor/share';

export const isApp = Capacitor.isNativePlatform();

/** Development/test builds expose feedback and tester tools; opt in to a production test build with VITE_TESTING=true. */
export const TESTING = import.meta.env.DEV || import.meta.env.VITE_TESTING === 'true';

const KEYS = ['bobbles.starlit.puzzles', 'bobbles.save', 'bobbles.save.backup', 'bobbles.settings', 'bobbles.log', 'bobbles.unfinished', 'bobbles.tester', 'bobbles.guide.declined'];

/** Android can clear a web view's storage; the app's own storage survives. Copy anything missing back before the game starts. */
export async function restoreSaved(): Promise<void> {
  if (!isApp) return;
  await Promise.all(
    KEYS.map(async (key) => {
      try {
        const { value } = await Preferences.get({ key });
        if (value !== null && localStorage.getItem(key) === null) localStorage.setItem(key, value);
      } catch {
        // keep going: the game still works from its own storage
      }
    }),
  );
}

/** Keep the app's own storage in step with every save. */
export function mirror(key: string, value: string | null): void {
  if (!isApp) return;
  const job = value === null ? Preferences.remove({ key }) : Preferences.set({ key, value });
  job.catch(() => undefined);
}

/** A gentle tap on the phone. */
export function tap(strong = false): void {
  if (isApp) Haptics.impact({ style: strong ? ImpactStyle.Medium : ImpactStyle.Light }).catch(() => undefined);
  else navigator.vibrate?.(strong ? [20, 60, 30] : 10);
}

/** The phone's Back button walks back through the game's own steps, and leaves the app from Home. */
export function listenBack(): void {
  if (!isApp) return;
  void CapApp.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else void CapApp.minimizeApp();
  });
}

/** Tell the game when the app goes to the background and comes back. */
export function listenPause(onChange: (paused: boolean) => void): void {
  if (!isApp) return;
  void CapApp.addListener('pause', () => onChange(true));
  void CapApp.addListener('resume', () => onChange(false));
}

/** Dark status-bar icons on light screens, light icons on dark ones. */
export function barsFor(darkBackground: boolean): void {
  if (!isApp) return;
  SystemBars.setStyle({ style: darkBackground ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined);
}

/** Opens the phone's share sheet (WhatsApp, email…). Returns false if sharing is not possible here. */
export async function shareText(title: string, text: string): Promise<boolean> {
  if (!isApp && !navigator.share) return false;
  try {
    if (isApp) await Share.share({ title, text, dialogTitle: title });
    else await navigator.share({ title, text });
  } catch {
    // the player closed the share sheet
  }
  return true;
}
