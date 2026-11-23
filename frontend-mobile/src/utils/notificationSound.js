// Web Audio API notification sound synthesizer (tanpa file audio eksternal, ringan & instan)
let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => { });
  }
  return audioCtx;
}

export function initNotificationAudio() {
  if (typeof window === 'undefined') return () => { };
  const unlock = () => {
    getAudioContext();
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
  return () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
}

function playTone(freq, startOffset, duration, type = 'sine', peakGain = 0.22) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Suara lonceng ceria saat ada pesanan online baru masuk */
export function playNewOrderSound() {
  try {
    playTone(523.25, 0.00, 0.18, 'triangle', 0.24); // C5
    playTone(659.25, 0.12, 0.18, 'triangle', 0.24); // E5
    playTone(783.99, 0.24, 0.22, 'triangle', 0.26); // G5
    playTone(1046.5, 0.38, 0.35, 'sine', 0.28);     // C6
  } catch (e) { }
}

/** Suara peringatan lembut 2 nada saat stok menipis */
export function playLowStockSound() {
  try {
    playTone(660, 0.00, 0.16, 'sine', 0.20);
    playTone(520, 0.20, 0.24, 'sine', 0.20);
  } catch (e) { }
}

/** Suara peringatan tegas 3 ketukan saat stok habis / minus */
export function playOutOfStockSound() {
  try {
    playTone(740, 0.00, 0.14, 'triangle', 0.25);
    playTone(740, 0.18, 0.14, 'triangle', 0.25);
    playTone(440, 0.36, 0.32, 'triangle', 0.26);
  } catch (e) { }
}

