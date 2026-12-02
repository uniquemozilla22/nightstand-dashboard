let audioContext: AudioContext | null = null;
let timer = 0;
let playing = false;

function getContext(): AudioContext | null {
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioContext) audioContext = new Ctx();
  return audioContext;
}

function chime(ctx: AudioContext, when: number): void {
  const notes = [523.25, 659.25, 783.99];
  for (let index = 0; index < notes.length; index++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = notes[index];
    const start = when + index * 0.18;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.2, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.95);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 1);
  }
}

export async function unlockAudio(): Promise<boolean> {
  const ctx = getContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  try {
    const buffer = ctx.createBuffer(1, 1, 22_050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    /* A silent buffer is only a gesture unlock; the chime still works without it. */
  }
  return ctx.state === 'running';
}

export function startAlarm(): boolean {
  stopAlarm();
  const ctx = getContext();
  if (!ctx || ctx.state !== 'running') return false;
  playing = true;
  const play = () => {
    if (!playing || !audioContext) return;
    chime(audioContext, audioContext.currentTime + 0.02);
    try {
      navigator.vibrate?.([180, 90, 180]);
    } catch {
      /* Some browsers reject vibration without a gesture. */
    }
  };
  play();
  timer = window.setInterval(play, 2_200);
  return true;
}

export function stopAlarm(): void {
  playing = false;
  if (timer) window.clearInterval(timer);
  timer = 0;
  try {
    navigator.vibrate?.(0);
  } catch {
    /* ignore */
  }
}

export async function previewAlarm(): Promise<void> {
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }
  chime(ctx, ctx.currentTime + 0.02);
  window.setTimeout(() => {
    if (audioContext) chime(audioContext, audioContext.currentTime + 0.02);
  }, 700);
}
