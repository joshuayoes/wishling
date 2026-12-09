import type { RefObject } from 'react';
import { NativeModules, PixelRatio, Platform, Share, TurboModuleRegistry, type HostInstance } from 'react-native';

/** The share image, in physical pixels: 4:5 portrait, the shape most feeds show uncropped. */
export const SHARE_IMAGE_WIDTH = 1080;
export const SHARE_IMAGE_HEIGHT = 1350;

/**
 * Sharing needs react-native-view-shot's native module, which only exists in dev-client builds
 * made after it was added. Older builds hide the Share button instead of crashing. iOS only:
 * React Native's Share can attach a file URL (plus a caption) on iOS but not on Android.
 */
export function canShareGazetteImage(): boolean {
  if (Platform.OS !== 'ios') return false;
  return (TurboModuleRegistry.get('RNViewShot') ?? NativeModules.RNViewShot) != null;
}

export type ShareGazetteResult = 'shared' | 'dismissed' | 'unavailable' | 'failed';

/**
 * Snapshots the off-screen share card and opens the iOS share sheet with the image and a caption.
 * Never throws: a failed capture or share comes back as 'failed'.
 */
export async function shareGazetteImage(cardRef: RefObject<HostInstance | null>, message: string): Promise<ShareGazetteResult> {
  if (!canShareGazetteImage() || !cardRef.current) return 'unavailable';
  try {
    // Loaded lazily so builds without the native module never evaluate it.
    const { captureRef } = await import('react-native-view-shot');
    const ratio = PixelRatio.get();
    const uri = await captureRef(cardRef, {
      format: 'png',
      quality: 1,
      result: 'tmpfile',
      width: SHARE_IMAGE_WIDTH / ratio,
      height: SHARE_IMAGE_HEIGHT / ratio,
      // The card sits off-screen; renderInContext draws it anyway (drawViewHierarchy can come back blank).
      useRenderInContext: true,
    });
    const url = uri.startsWith('file://') ? uri : `file://${uri}`;
    const result = await Share.share({ url, message });
    return result.action === Share.sharedAction ? 'shared' : 'dismissed';
  } catch (error) {
    if (__DEV__) console.warn('[gazette share] failed', error);
    return 'failed';
  }
}
