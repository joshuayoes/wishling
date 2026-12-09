import { useRef, useState } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';

import { Button } from '@/components/ui';
import { gazetteShareMessage } from '@/domain/gazetteShare';
import type { ObituaryFacts } from '@/domain/obituary';
import { canShareGazetteImage, shareGazetteImage } from '@/services/gazetteShare';

import { GazetteShareCard } from './GazetteShareCard';

type GazetteShareButtonProps = {
  facts: ObituaryFacts;
  headline: string;
  /** The finished obituary, or null while it's still being written (the button waits). */
  obituaryText: string | null;
};

/**
 * "Share the Gazette": renders the share card off-screen, snapshots it and opens the share sheet.
 * Renders nothing on builds without the capture module, so older dev clients keep working.
 */
export function GazetteShareButton({ facts, headline, obituaryText }: GazetteShareButtonProps) {
  const cardRef = useRef<HostInstance>(null);
  const [busy, setBusy] = useState(false);
  const [available] = useState(canShareGazetteImage);

  if (!available) return null;

  const ready = obituaryText !== null;
  const onShare = async () => {
    if (busy || !ready) return;
    setBusy(true);
    await shareGazetteImage(cardRef, gazetteShareMessage(facts));
    setBusy(false);
  };

  return (
    <>
      <View style={styles.offscreen} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <GazetteShareCard ref={cardRef} facts={facts} headline={headline} obituaryText={obituaryText} />
      </View>
      <Button
        label={busy ? 'Preparing…' : ready ? 'Share the Gazette' : 'Still printing…'}
        variant="secondary"
        onPress={() => void onShare()}
        disabled={busy || !ready}
        testID="funeral-share"
      />
    </>
  );
}

const styles = StyleSheet.create({
  // Laid out but never visible: far off the left edge of the window.
  offscreen: { position: 'absolute', top: 0, left: -10_000 },
});
