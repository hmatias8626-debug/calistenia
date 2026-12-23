"""Compone la música de entrenamiento desde cero: rock épico estilo años 80, 120 bpm, re menor.

La melodía es original. Uso: python herramientas/componer_musica.py   (necesita numpy y ffmpeg)
El archivo lleva un margen antes y después para que la app lo repita sin cortes.
"""
import subprocess
from pathlib import Path
import numpy as np

SR, BPM, COMPASES, MARGEN = 44100, 120, 32, 0.5
NEGRA = 60 / BPM
N = round(COMPASES * 4 * NEGRA * SR)
rng = np.random.default_rng(84)
# volumen y cuánta sala (reverberación) lleva cada instrumento
MEZCLA = {"bombo": (.95, .03), "caja": (.95, .30), "toms": (.8, .25), "platos": (.55, .12), "bajo": (.50, 0),
          "guitarra": (.34, .08), "fanfarria": (.95, .28), "colchon": (.38, .30), "solista": (.75, .32)}
pista = {k: np.zeros((N, 2)) for k in MEZCLA}

nota = lambda m: 440 * 2 ** ((m - 69) / 12)
tiempo = lambda d: np.arange(int(d * SR)) / SR


def poner(canal, compas, negras, onda, vol=1.0, pan=0.0):
    """Suma un sonido. Lo que pasa del final sigue al principio: el ciclo cierra."""
    i = round((compas * 4 + negras) * NEGRA * SR)
    np.add.at(pista[canal], (i + np.arange(len(onda))) % N,
              np.outer(onda * vol, [np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)]) * 1.414)


def filtro(x, lo=None, hi=None, orden=4):
    f, X = np.fft.rfftfreq(len(x), 1 / SR), np.fft.rfft(x)
    if lo: X = X / (1 + (lo / np.maximum(f, 1)) ** orden)
    if hi: X = X / (1 + (f / hi) ** orden)
    return np.fft.irfft(X, len(x))


def bordes(x, ini=.003, fin=.02):
    a, b = max(1, int(ini * SR)), max(1, int(fin * SR))
    x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b)
    return x


def sierra(f, t, armonicos=40):
    """Diente de sierra sin aspereza digital. f puede variar en el tiempo."""
    fase = 2 * np.pi * (np.cumsum(f) / SR if np.ndim(f) else f * t) + rng.random() * 6.28
    n = min(armonicos, int(SR / 2.2 / np.max(f)))
    return sum(np.sin(k * fase) / k for k in range(1, n + 1)) * .6


def bombo():
    t = tiempo(.3); return bordes(np.tanh(2 * np.sin(2 * np.pi * (52 * t + 4 * (1 - np.exp(-t * 38)))) * np.exp(-t * 11)) + filtro(rng.standard_normal(len(t)), 2500) * np.exp(-t * 180) * .25, .0005)


def caja():
    """Caja con sala cortada de golpe, el sonido típico de la época."""
    t = tiempo(.34); r = filtro(rng.standard_normal(len(t)), 350, 7500)
    return bordes(r * (np.exp(-t * 26) * .55 + .16 * (t < .24) * np.exp(-t * 2)) + np.sin(2 * np.pi * (185 * t + .5 * (1 - np.exp(-t * 60)))) * np.exp(-t * 20) * .7, .0005, .08)


def tom(m):
    t = tiempo(.5); return bordes(np.sin(2 * np.pi * (nota(m) * t + 1.4 * (1 - np.exp(-t * 18)))) * np.exp(-t * 7) + filtro(rng.standard_normal(len(t)), 300, 4000) * np.exp(-t * 35) * .25, .0005)


def plato(d, corte=6500):
    t = tiempo(d); return bordes(filtro(rng.standard_normal(len(t)), corte) * np.exp(-t * 4.5 / d), .0005)


def guitarra(m, d, muteada):
    """Quinta con distorsión. Muteada: la mano apoyada en las cuerdas."""
    t = tiempo(d); x = sum(sierra(nota(n) * det, t) * v for n, v in ((m, 1), (m + 7, .7), (m + 12, .5)) for det in (.998, 1.002))
    x = filtro(x, 90, 900 if muteada else 3800, 2) * np.exp(-t * (13 if muteada else 1.6))
    return bordes(filtro(np.tanh(x * (3.5 if muteada else 4.5)), 110, 3800) * (.75 if muteada else .55), .002, .025)


def bronce(m, d):
    """Sintetizador de fanfarria: abre el brillo al atacar."""
    t = tiempo(d + .12); f = nota(m)
    x = sum(sierra(f * det, t, 24) for det in (.994, .999, 1.003, 1.007)) / 4
    abre = np.minimum(1, t / .05) * (.45 + .55 * np.exp(-t * 2.5))
    y = filtro(x, 150, 1100, 2) * (1 - abre) + filtro(x, 150, 5200, 2) * abre
    return bordes(y * (.8 + .2 * np.exp(-t * 6)), .012, .12)


def colchon(ms, d):
    t = tiempo(d + .3); return bordes(filtro(sum(sierra(nota(m) * det, t, 12) for m in ms for det in (.996, 1.004)) / len(ms) / 2, 200, 1600, 2), .15, .3)


def solista(m, d):
    """Guitarra líder con vibrato que entra de a poco."""
    t = tiempo(d + .06); f = nota(m) * (1 + .006 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - .18) * 4, 0, 1))
    return bordes(filtro(np.tanh(sierra(f, t, 30) * 3), 250, 3200, 2) * .5 * np.exp(-t * .5), .006, .06)


# Acorde de cada compás: raíz de guitarra y voces del colchón
RE, SIB, FA, DO, SOL, LA = (38, (62, 65, 69)), (34, (62, 65, 70)), (41, (60, 65, 69)), (36, (60, 64, 67)), (43, (62, 67, 70)), (33, (61, 64, 69))
ESTROFA = [RE, RE, SIB, DO, RE, RE, SOL, LA]
ESTRIBILLO = [RE, SIB, FA, DO, SOL, SIB, LA, LA]
PUENTE = [SIB, DO, RE, RE, SOL, SIB, DO, LA]

FANFARRIA = [[(0, 1.5, 69), (1.5, .5, 74), (2, 2, 77)], [(0, 1, 77), (1, 1, 74), (2, 2, 70)],
             [(0, 1.5, 72), (1.5, .5, 77), (2, 2, 81)], [(0, 1, 79), (1, 1, 76), (2, 2, 72)],
             [(0, 1.5, 74), (1.5, .5, 79), (2, 2, 82)], [(0, .5, 82), (.5, .5, 81), (1, 1, 79), (2, 2, 77)],
             [(0, 1, 76), (1, 1, 79), (2, 2, 81)], [(0, 2.5, 73), (3, .5, 76), (3.5, .5, 81)]]
LIDER = [[(0, 1, 74), (1, .5, 77), (1.5, 2.5, 82)], [(0, .5, 79), (.5, .5, 76), (1, 3, 72)],
         [(0, 1, 69), (1, 1, 74), (2, 1, 77), (3, 1, 76)], [(0, 3.5, 74)],
         [(0, 1, 79), (1, .5, 82), (1.5, 2.5, 86)], [(0, .5, 84), (.5, .5, 82), (1, 3, 77)],
         [(0, 1, 76), (1, 1, 79), (2, 2, 84)], [(0, 3, 81), (3, .5, 79), (3.5, .5, 76)]]
RESPUESTA = {1: [(2.5, .5, 69), (3, 1, 72)], 3: [(2, .5, 67), (2.5, .5, 72), (3, 1, 76)], 5: [(2.5, .5, 74), (3, 1, 77)]}

K, C = bombo(), caja()
for c in range(COMPASES):
    parte, b = divmod(c, 8)
    raiz, voces = (ESTROFA, ESTRIBILLO, PUENTE, ESTRIBILLO)[parte][b]
    grande, remate = parte in (1, 3), b == 7

    # Guitarra: corcheas apagadas con acentos abiertos
    acentos = {0: 1.5, 6: 1} if not grande else {0: 1.5, 3: 1.5, 6: 1}
    for lado, pan in ((0, -.75), (1, .75)):
        i = 0
        while i < 8:
            if i in acentos:
                largo = acentos[i]; poner("guitarra", c, i / 2 + lado * .012, guitarra(raiz + 12 if raiz < 36 else raiz, largo * NEGRA, False), .85, pan); i += int(largo * 2)
            else:
                poner("guitarra", c, i / 2 + lado * .012, guitarra(raiz + 12 if raiz < 36 else raiz, NEGRA / 2, True), .8, pan); i += 1
    for i in range(8):
        t = tiempo(NEGRA / 2 * .92); m = raiz + 12 if i == 7 and not remate else raiz
        poner("bajo", c, i / 2, bordes(np.tanh(filtro(sierra(nota(m if m > 35 else m + 12), t, 20), 45, 1100, 2) * 2.2) * np.exp(-t * 2.5)), .9 if i % 2 == 0 else .75)
    poner("colchon", c, 0, colchon(voces, 4 * NEGRA))

    # Batería
    for q in ((0, 1.5, 2) if not grande else (0, 1.5, 2, 3.5)): poner("bombo", c, q, K)
    for q in ((1, 3) if not remate else (1,)): poner("caja", c, q, C)
    for i in range(8 if not remate else 4): poner("platos", c, i / 2, plato(.22 if grande else .07), .42 if i % 2 == 0 else .28, .3)
    if remate:
        for i, m in enumerate((50, 50, 47, 47, 43, 43, 38, 38)): poner("toms", c, 2 + i / 4, tom(m), .7 + i * .04, .5 - i * .14)
        for q in (3, 3.5): poner("caja", c, q, C, .7)
    if b == 0 or (grande and b == 4): poner("platos", c, 0, plato(2.2, 3800), .9, -.3)

    # Melodías
    if grande:
        for q, d, m in FANFARRIA[b]:
            poner("fanfarria", c, q, bronce(m, d * NEGRA)); poner("fanfarria", c, q, bronce(m - 12, d * NEGRA), .55, -.3)
            if parte == 3: poner("solista", c, q, solista(m + 12 if m < 74 else m, d * NEGRA), .45, .35)
    elif parte == 2:
        for q, d, m in LIDER[b]: poner("solista", c, q, solista(m, d * NEGRA))
    else:
        for q, d, m in RESPUESTA.get(b, []): poner("fanfarria", c, q, bronce(m, d * NEGRA), .75)
        if b == 6: poner("fanfarria", c, 0, bronce(67, 2 * NEGRA), .7); poner("fanfarria", c, 2, bronce(70, 2 * NEGRA), .75)
        if b == 7: poner("fanfarria", c, 0, bronce(69, 1.8 * NEGRA), .85)

# Sala compartida, calculada en círculo para que el ciclo cierre
t = tiempo(1.7)
sala = np.zeros((N, 2))
for l in (0, 1): sala[:len(t), l] = filtro(rng.standard_normal(len(t)), 250, 5500) * np.exp(-t * 3.6) * np.minimum(1, t / .02) * .035
mezcla, envio = np.zeros((N, 2)), np.zeros((N, 2))
for k, (vol, reverb) in MEZCLA.items():
    x = pista[k] * vol
    print(f"{k:9} pico {np.abs(x).max():.2f}  rms {20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9):6.1f} dB")
    mezcla += x; envio += x * reverb
mezcla += np.fft.irfft(np.fft.rfft(envio, axis=0) * np.fft.rfft(sala, axis=0), N, axis=0)
mezcla = np.tanh(mezcla * .55)
mezcla *= .7 / np.abs(mezcla).max()
m = round(MARGEN * SR)
final = np.vstack([mezcla[-m:], mezcla, mezcla[:m]])
print("ciclo", N / SR, "s")
salida = Path(__file__).parent.parent / "medios" / "musica.m4a"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "aac", "-b:a", "112k", "-movflags", "+faststart", str(salida)],
               input=final.astype("<f4").tobytes(), check=True)
