"""Análisis de la voz original: tono (YIN), cuándo hay voz y dónde empieza cada nota.

El resultado se guarda en analisis.json y lo usa la página para comparar
lo que canta la persona con lo que canta el artista.
"""
import numpy as np

PASO = 0.02  # segundos entre mediciones (50 por segundo)


def _yin_frames(frames, sr, fmin=70.0, fmax=1100.0, umbral=0.15):
    """YIN vectorizado. frames: (n, largo). Devuelve (f0 Hz o 0, claridad)."""
    n, largo = frames.shape
    tau_max = min(int(sr / fmin) + 2, largo // 2)
    tau_min = max(int(sr / fmax), 2)
    w = largo - tau_max
    # Función de diferencia con FFT: d(tau) = r0(tau) + rtau - 2*acf(tau)
    x = frames
    tam = 1 << int(np.ceil(np.log2(largo + w)))
    X = np.fft.rfft(x, tam, axis=1)
    ventana = np.zeros((1, largo)); ventana[0, :w] = 1
    acf = np.fft.irfft(X * np.conj(np.fft.rfft(x * ventana, tam, axis=1)), tam, axis=1)
    acf = acf[:, :tau_max]
    cuad = np.cumsum(np.concatenate([np.zeros((n, 1)), x * x], axis=1), axis=1)
    e0 = cuad[:, w] - cuad[:, 0]
    taus = np.arange(tau_max)
    et = cuad[:, taus + w] - cuad[:, taus]
    d = e0[:, None] + et - 2 * acf
    d[:, 0] = 0
    # Normalización acumulada
    acum = np.cumsum(d[:, 1:], axis=1)
    cmnd = np.ones_like(d)
    cmnd[:, 1:] = d[:, 1:] * taus[1:] / np.maximum(acum, 1e-12)
    f0 = np.zeros(n); clar = np.zeros(n)
    sub = cmnd[:, tau_min:]
    debajo = sub < umbral
    for i in range(n):
        idx = np.flatnonzero(debajo[i])
        if idx.size == 0:
            continue
        t = idx[0]
        # bajar hasta el mínimo local
        fila = sub[i]
        while t + 1 < fila.size and fila[t + 1] < fila[t]:
            t += 1
        tau = t + tau_min
        if 1 <= tau < tau_max - 1:
            a, b, c = cmnd[i, tau - 1], cmnd[i, tau], cmnd[i, tau + 1]
            den = a - 2 * b + c
            tau = tau + (0.5 * (a - c) / den if abs(den) > 1e-12 else 0)
        f0[i] = sr / tau
        clar[i] = 1 - fila[t]
    return f0, clar


def analizar_voz(voz, sr):
    """voz: array mono float. Devuelve un dict listo para JSON."""
    # Bajamos a 16 kHz para que sea rápido; alcanza para voces.
    objetivo = 16000
    if sr != objetivo:
        n_nuevo = int(len(voz) * objetivo / sr)
        voz = np.interp(np.linspace(0, len(voz) - 1, n_nuevo), np.arange(len(voz)), voz)
        sr = objetivo
    largo = 1024
    hop = int(PASO * sr)
    pad = np.concatenate([np.zeros(largo // 2), voz, np.zeros(largo)])
    n = max(1, (len(voz)) // hop)
    idx = np.arange(largo)[None, :] + hop * np.arange(n)[:, None]
    frames = pad[idx]
    rms = np.sqrt((frames ** 2).mean(axis=1) + 1e-12)
    db = 20 * np.log10(rms + 1e-9)
    tope = np.percentile(db, 99)
    activo = db > tope - 30
    f0 = np.zeros(n); clar = np.zeros(n)
    bloque = 2000
    sel = np.flatnonzero(activo)
    for k in range(0, sel.size, bloque):
        s = sel[k:k + bloque]
        f, c = _yin_frames(frames[s], sr)
        f0[s] = f; clar[s] = c
    midi = np.where(f0 > 0, 69 + 12 * np.log2(np.maximum(f0, 1e-6) / 440.0), np.nan)
    midi[~activo] = np.nan
    # Limpiar saltos de octava aislados y puntitos sueltos (mediana de 5)
    midi = _mediana_nan(midi, 5)
    sonora = ~np.isnan(midi)
    sonora = _quitar_cortos(sonora, 3)
    midi[~sonora] = np.nan
    inicios = _inicios_de_nota(midi)
    validos = midi[sonora]
    rango = [float(np.percentile(validos, 5)), float(np.percentile(validos, 95))] if validos.size else [55.0, 72.0]
    return {
        "paso": PASO,
        "duracion": float(n * PASO),
        "nota": [None if np.isnan(m) else round(float(m), 2) for m in midi],
        "volumen": [round(float(max(0.0, min(1.0, (d - (tope - 40)) / 40))), 2) for d in db],
        "inicios": [round(float(t), 3) for t in inicios],
        "rango": [round(rango[0], 2), round(rango[1], 2)],
    }


def _mediana_nan(x, k):
    r = k // 2
    out = x.copy()
    for i in range(len(x)):
        v = x[max(0, i - r): i + r + 1]
        v = v[~np.isnan(v)]
        if np.isnan(x[i]) or v.size == 0:
            continue
        out[i] = np.median(v)
    return out


def _quitar_cortos(mask, minimo):
    out = mask.copy()
    i = 0
    n = len(mask)
    while i < n:
        if mask[i]:
            j = i
            while j < n and mask[j]:
                j += 1
            if j - i < minimo:
                out[i:j] = False
            i = j
        else:
            i += 1
    return out


def _inicios_de_nota(midi):
    """Momento en que arranca cada nota: después de un silencio o en un cambio
    de nota que se sostiene."""
    inicios = []
    n = len(midi)
    previa = np.nan
    silencio = 99
    estable = None
    for i in range(n):
        m = midi[i]
        if np.isnan(m):
            silencio += 1
            continue
        if silencio >= 4:
            inicios.append(i * PASO)
            estable = m
        elif estable is not None and abs(m - estable) > 0.8:
            sig = midi[i:i + 4]
            if np.sum(np.abs(sig[~np.isnan(sig)] - m) < 0.5) >= 3:
                if not inicios or i * PASO - inicios[-1] > 0.12:
                    inicios.append(i * PASO)
                estable = m
        silencio = 0
        previa = m
    return inicios
