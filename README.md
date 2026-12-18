# 🎤 Canto

Karaoke que te acompaña: pegás un link de YouTube, Canto le saca la voz a la canción y te escucha mientras cantás. Si te salís del tono o del ritmo, la voz original aparece sola para que te vuelvas a encontrar, y cuando vas bien se va de a poco.

## Qué hace

- **Link de YouTube → karaoke.** Baja el audio, separa la voz de la música (con Demucs, un programa de inteligencia artificial que corre en tu compu) y guarda las dos pistas.
- **Te escucha por el micrófono.** Compara la nota que cantás con la del artista, 30 veces por segundo. Si cantás una octava más abajo o más arriba (por ejemplo, un hombre cantando una canción de mujer), cuenta como bien.
- **Voz guía automática.** Si desafinás, si te callás cuando va la voz o si entrás siempre antes o después del tiempo, sube la voz original en medio segundo. Cuando volvés a ir bien, espera un momento y la baja despacio (unos 6 segundos).
- **Cambiar la tonalidad.** Botones de − y + medio tono para toda la canción (música y voz guía juntas). Si nota que las notas altas te cuestan, te sugiere bajar.
- **Te muestra cómo vas.** Las notas del artista pasan como líneas rosas y tu voz como puntitos: verdes si estás en la nota, naranjas si no.
- También podés **subir un archivo de audio** (mp3, m4a, etc.) si YouTube no deja bajar alguna canción.

## Cómo abrirla

Necesitás **Python 3.12** (una sola vez): bajalo de https://www.python.org/downloads/ . En Windows, al instalarlo marcá la casilla *Add python.exe to PATH*.

- **Mac:** doble clic en `iniciar.command`. Si la Mac dice que no puede abrirlo, hacé clic derecho → Abrir → Abrir.
- **Windows:** doble clic en `iniciar.bat`.
- **Linux:** `bash iniciar.sh`

La primera vez instala todo lo necesario (tarda entre 5 y 10 minutos y baja cerca de 1 GB). Después abre en segundos. Se abre sola en el navegador en http://localhost:8765 . Para cerrarla, cerrá la ventana negra.

La primera canción tarda un poco más porque baja el programa que separa la voz (unos 80 MB). Separar una canción de 4 minutos lleva entre 1 y 5 minutos según la compu.

## Usarla en otra compu

1. En esa compu, entrá a https://github.com/erikalad/canto con tu usuario, tocá **Code → Download ZIP** y descomprimilo. (O agregá a la otra persona como colaboradora del repositorio en *Settings → Collaborators*.)
2. Instalá Python 3.12 si no lo tiene.
3. Doble clic en `iniciar.command` (Mac) o `iniciar.bat` (Windows).

Cada compu guarda sus propias canciones en la carpeta `biblioteca`.

## Por qué corre en cada compu y no en internet

Separar la voz necesita bastante fuerza de cálculo, y YouTube bloquea la descarga desde servidores en la nube. Además el navegador solo deja usar el micrófono en páginas seguras o en tu propia compu. Corriéndola en cada compu anda gratis y sin depender de nadie.

## Consejos

- **Con auriculares anda mucho mejor:** el micrófono solo te escucha a vos. Con parlantes elegí *Con parlantes* en Ajustes (activa el cancelador de eco), pero el micrófono puede escuchar la voz guía y confundirse un poco.
- Si no detecta tu voz, subí la **Sensibilidad del micrófono**: la barrita verde tiene que pasar la rayita blanca cuando cantás, y quedar por debajo cuando estás en silencio.
- **Exigencia:** *Fácil* acepta casi un medio tono de diferencia, *Normal* un poco más de un cuarto de tono y *Exigente* menos.
- **Voz guía:** *Automática* es lo normal; *Siempre* la deja prendida para aprender la canción; *Nunca* para cantar sola.
- Barra espaciadora: pausa y sigue.

## Si algo falla

- **"YouTube no dejó bajar esta canción":** cerrá y volvé a abrir Canto (al abrir se actualiza el programa que baja de YouTube) y probá de nuevo. Si sigue, subí el archivo de audio.
- **No me escucha:** el navegador tiene que tener permiso para el micrófono (el ícono del candadito o de la cámara al lado de la dirección).

## Para quien programe

- `canto/servidor.py`: servidor local (FastAPI). `canto/procesar.py`: descarga (yt-dlp), separación (Demucs htdemucs), mp3 y cambio de tono (ffmpeg rubberband). `canto/analisis.py`: melodía de la voz (YIN) y comienzos de nota.
- `web/`: página sin dependencias. `afinacion.js` detecta la nota del micrófono (YIN), `guia.js` decide cuánto subir la voz guía y cuándo sugerir otra tonalidad, `app.js` maneja audio y pantalla.
- Pruebas: `node pruebas/entrenador.test.mjs`. Simulación con audio: `python pruebas/crear_cancion.py carpeta` y `node pruebas/simulacion.mjs analisis.json cantante.f32`.

Uso personal. Bajar audio de YouTube va contra sus condiciones de uso.
