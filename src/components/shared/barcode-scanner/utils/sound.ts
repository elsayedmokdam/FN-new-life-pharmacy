export function playScanBeep(kind: "success" | "error" = "success") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === "success" ? "sine" : "triangle";
    osc.frequency.value = kind === "success" ? 1180 : 320;
    gain.gain.value = 0.07;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (kind === "success" ? 0.085 : 0.16));
    window.setTimeout(() => {
      void ctx.close();
    }, 260);
  } catch {
    // Ignore autoplay-policy or unsupported Web Audio errors
  }
}
