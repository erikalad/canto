// Metrónomo que va pegado a la canción: los golpes caen en tiempos de la canción
// (fase + k · 60/bpm), así sigue bien aunque pauses o saltes.
export class Metronomo {
  constructor() { this.bpm = 80; this.fase = 0; this.activo = false; this.volumen = 0.6; this.ultimo = null; this.golpes = []; }
  get periodo() { return 60 / this.bpm; }
  reiniciar(pos) { this.ultimo = Math.ceil((pos - this.fase) / this.periodo - 1e-6) - 1; }
  // Programa los golpes que caen en los próximos 150 ms.
  programar(ctx, destino, pos, cuandoEn) {
    if (!this.activo) return;
    if (this.ultimo == null) this.reiniciar(pos);
    for (let k = this.ultimo + 1; ; k++) {
      const s = this.fase + k * this.periodo;
      if (s > pos + 0.15) break;
      this.ultimo = k;
      if (s < pos - 0.02) continue;
      const t = cuandoEn(s);
      const fuerte = ((k % 4) + 4) % 4 === 0;
      const o = ctx.createOscillator(); o.frequency.value = fuerte ? 1760 : 1180;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(this.volumen * (fuerte ? 0.9 : 0.55), t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.06);
      o.connect(g).connect(destino); o.start(t); o.stop(t + 0.07);
      this.golpes.push({ s, fuerte });
      if (this.golpes.length > 16) this.golpes.shift();
    }
  }
  // Marcar el tempo tocando el botón al ritmo: devuelve true cuando ya alcanza.
  marcar(posCancion) {
    const ahora = performance.now() / 1000;
    this.toques = (this.toques || []).filter((x) => ahora - x.r < 3);
    this.toques.push({ r: ahora, s: posCancion });
    if (this.toques.length < 3) return false;
    const difs = [];
    for (let i = 1; i < this.toques.length; i++) difs.push(this.toques[i].r - this.toques[i - 1].r);
    difs.sort((a, b) => a - b);
    const p = difs[Math.floor(difs.length / 2)];
    if (p < 0.25 || p > 2) return false;
    this.bpm = Math.round(60 / p);
    this.fase = this.toques[this.toques.length - 1].s;
    this.ultimo = null;
    return true;
  }
}
