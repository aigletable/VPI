import type { TimerSoundKind } from '../types/workspace';

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new Ctx();
  }
  if (sharedAudioContext.state === 'suspended') {
    void sharedAudioContext.resume();
  }
  return sharedAudioContext;
}

function playSoftNote(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number
) {
  const startTime = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + durationSec + 0.05);
}

export function playTimerSound(kind: TimerSoundKind): void {
  if (kind === 'mute') return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (kind === 'chime') {
      // Carillon doux Do - Mi - Sol
      playSoftNote(ctx, 523.25, 0.0, 0.9, 0.16);
      playSoftNote(ctx, 659.25, 0.22, 1.0, 0.15);
      playSoftNote(ctx, 783.99, 0.44, 1.4, 0.17);
      return;
    }

    // Bol tibétain chaleureux
    playSoftNote(ctx, 432, 0.0, 2.3, 0.18);
    playSoftNote(ctx, 864, 0.0, 1.6, 0.05);
  } catch {
    // Ignore si l'audio est bloqué
  }
}
