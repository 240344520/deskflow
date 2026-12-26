// Global site audio bus to coordinate playback across workbench & focus audio sources.
export type AudioChannelId =
  | 'news-tts'
  | 'dudu-speech'
  | 'workbench-music'
  | 'media-viewer'
  | 'focus-noise';

interface AudioClaimDetail {
  channel: AudioChannelId;
  isAmbient?: boolean;
}

const EVENT_NAME = 'site:audio-claim';

export function claimAudioChannel(channel: AudioChannelId, options?: { isAmbient?: boolean }) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<AudioClaimDetail>(EVENT_NAME, {
      detail: { channel, isAmbient: options?.isAmbient === true },
    }),
  );
}

export function onAudioChannelConflict(
  myChannel: AudioChannelId,
  onPause: (winner: AudioChannelId) => void,
  options?: { yieldToAmbient?: boolean },
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<AudioClaimDetail>).detail;
    if (!detail || detail.channel === myChannel) return;
    if (detail.isAmbient && !options?.yieldToAmbient) return;
    onPause(detail.channel);
  };
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}
