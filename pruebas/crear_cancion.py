"""Crea una canción de prueba (voz sintética + música) en la carpeta indicada.
Uso: python pruebas/crear_cancion.py CARPETA"""
import sys
from pathlib import Path
import numpy as np
import soundfile as sf

dest = Path(sys.argv[1]); dest.mkdir(parents=True, exist_ok=True)
sr, dur = 44100, 30
t = np.arange(sr * dur) / sr
melodia = [60, 62, 64, 65, 67, 65, 64, 62, 60, 64, 67, 72, 71, 69, 67, 0]
voz = np.zeros_like(t)
for i in range(int(dur / 0.6)):
    m = melodia[i % len(melodia)]
    if m == 0:
        continue
    a, b = int(i * 0.6 * sr), int((i * 0.6 + 0.55) * sr)
    tt = t[a:b] - t[a]
    f = 440 * 2 ** ((m - 69) / 12) * (1 + 0.004 * np.sin(2 * np.pi * 5.5 * tt))
    fase = 2 * np.pi * np.cumsum(f) / sr
    env = np.minimum(1, tt / 0.03) * np.minimum(1, (tt[-1] - tt) / 0.05)
    voz[a:b] = env * (0.5 * np.sin(fase) + 0.25 * np.sin(2 * fase) + 0.12 * np.sin(3 * fase))
mus = np.zeros_like(t)
for k in range(int(dur / 2.4)):
    a = int(k * 2.4 * sr); n = int(2.4 * sr); tt = t[a:a + n] - t[a]
    for m in ([48, 64, 67], [43, 62, 67], [45, 60, 64], [41, 60, 65])[k % 4]:
        mus[a:a + n] += 0.1 * np.sin(2 * np.pi * 440 * 2 ** ((m - 69) / 12) * tt) * np.exp(-tt * 0.8)
for b in np.arange(0, dur, 0.6):
    a = int(b * sr); n = int(0.08 * sr)
    mus[a:a + n] += 0.3 * np.random.randn(n) * np.exp(-np.arange(n) / sr * 40)
st = lambda x: np.stack([x, x], 1)
sf.write(dest / "voz.wav", st(voz * 0.7), sr)
sf.write(dest / "musica.wav", st(mus), sr)
sf.write(dest / "mezcla.wav", st(voz * 0.7 + mus) * 0.8, sr)
print("listo", dest)
