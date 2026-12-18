# 🎤 Canto

Karaoke que te acompaña: pegás un link de YouTube, Canto le saca la voz a la canción y te escucha mientras cantás. Si te salís del tono o del ritmo, la voz original aparece sola para que te vuelvas a encontrar, y cuando vas bien se va de a poco.

## Qué hace

![Pantalla de canto](docs/pantalla.png)

- **Buscás la canción por nombre** (o pegás el link de YouTube), y tus canciones se pueden filtrar y ordenar por nombre, artista, más recientes, mejor % o más cantadas. Mientras se prepara, la tarjeta muestra cada paso.
- **Link de YouTube → karaoke.** Baja el audio, separa la voz de la música (con Demucs, un programa de inteligencia artificial que corre en tu compu) y guarda las dos pistas.
- **Te escucha por el micrófono.** Reconoce tu nota con el método de McLeod (el de muchas apps de afinación), 50 veces por segundo, con el volumen mínimo acomodado solo al ruido de fondo y una prueba de micrófono de 6 segundos la primera vez. Abajo a la izquierda ves qué nota estás cantando y cuál va. Si cantás una octava más abajo o más arriba (por ejemplo, un hombre cantando una canción de mujer), cuenta como bien.
- **Voz guía automática.** Si desafinás, si te callás cuando va la voz o si entrás siempre antes o después del tiempo, sube la voz original en medio segundo. Cuando volvés a ir bien, espera un momento y la baja despacio (unos 6 segundos).
- **Cambiar la tonalidad.** Botones de − y + medio tono para toda la canción (música y voz guía juntas). Si nota que las notas altas te cuestan, te sugiere bajar.
- **Notas como en los juegos de karaoke** (al estilo SingStar o UltraStar): la melodía pasa como barras de derecha a izquierda, tu voz es una estela celeste, y la parte de cada nota que acertás se pinta. Cada nota queda como perfecta, bien o fallada.
- **Puntaje en vivo:** % de notas acertadas, cuántas acertaste y fallaste, y tu racha. Al final, un resumen con estrellas.
- **Letra karaoke** abajo, que se va pintando al ritmo de la voz. Sale de [LRCLIB](https://lrclib.net), una base libre de letras sincronizadas, y se acomoda sola si el video tiene una intro más larga. Si una canción no está, se canta igual sin letra y en Ajustes podés buscarla con otro nombre o correrla unos segundos.
- **Ejercicios para afinar:** 26 ejercicios en 5 niveles, agrupados en Para empezar, Afinación, Ritmo, Escalas y arpegios y Agilidad. Arrancan en tu nota cómoda, con una explicación de cómo leer la pantalla y avisos de "estás alto", "estás bajo" o "llegaste tarde".
- **Canciones a dos voces:** 6 canciones tradicionales o de dominio público (Estrellita, Fray Santiago en canon, Cumpleaños feliz, La cucaracha, Himno de la alegría y Noche de paz) con una segunda voz sonando mientras cantás la melodía. En tus propias canciones podés sumar una segunda voz automática, una tercera arriba o abajo de la melodía.
- **Metrónomo:** con velocidad ajustable. En los ejercicios va prendido; en las canciones tocás "Marcar" 4 veces al ritmo y te sigue.
- **Tonalidad:** detecta la tonalidad original (por ejemplo, *La menor*), te dice en cuál queda cada versión que probás y guarda tu mejor % en cada una.
- También podés **subir un archivo de audio** (mp3, m4a, etc.) si YouTube no deja bajar alguna canción.

## Cómo abrirla

Necesitás **Python 3.12** (una sola vez): bajalo de https://www.python.org/downloads/ . En Windows, al instalarlo marcá la casilla *Add python.exe to PATH*.

- **Mac:** doble clic en `iniciar.command`. Si la Mac dice que no puede abrirlo, hacé clic derecho → Abrir → Abrir.
- **Windows:** doble clic en `iniciar.bat`.
- **Linux:** `bash iniciar.sh`

La primera vez instala todo lo necesario y crea el ícono **Canto** en el Escritorio (y en Aplicaciones o en el menú Inicio). Desde ahí, con doble clic se abre como una app, sin la ventana negra: el programa corre por dentro y se apaga solo un par de minutos después de cerrar la ventana.

La primera vez instala (tarda entre 5 y 10 minutos y baja cerca de 1 GB). Después abre en segundos. Se abre sola en el navegador en http://localhost:8765 . Para cerrarla, cerrá la ventana negra.

La primera canción tarda un poco más porque baja el programa que separa la voz (unos 80 MB). Separar una canción de 4 minutos lleva entre 1 y 5 minutos según la compu.

## Usarla en otra compu

1. En esa compu, entrá a https://github.com/erikalad/canto con tu usuario, tocá **Code → Download ZIP** y descomprimilo. (O agregá a la otra persona como colaboradora del repositorio en *Settings → Collaborators*.)
2. Instalá Python 3.12 si no lo tiene.
3. Doble clic en `iniciar.command` (Mac) o `iniciar.bat` (Windows).

Cada compu guarda sus propias canciones en la carpeta `biblioteca`.

## Versión en internet (sin instalar nada)

Canto también puede vivir gratis en **Hugging Face Spaces** (2 procesadores y 16 GB de memoria, sin costo). Diferencias con la versión de la compu:

- **YouTube casi seguro no deja bajar desde ahí** (bloquea los servidores en la nube). En la versión de internet lo seguro es **subir el archivo de audio**.
- Separar la voz tarda más: alrededor de lo que dura la canción.
- Si nadie la usa por 2 días se duerme; al abrirla tarda un minuto en despertar, y las canciones preparadas se borran.

Cómo dejarla andando (una sola vez):

1. Creá una cuenta gratis en https://huggingface.co/join .
2. Creá un Space nuevo en https://huggingface.co/new-space : nombre `canto`, tipo **Docker**, plantilla **Blank**, hardware **CPU basic (gratis)**.
3. En el Space, *Settings → Variables and secrets → New secret*: nombre `CANTO_CLAVE` y una clave que inventes (es la que van a usar para entrar).
4. Creá un token en https://huggingface.co/settings/tokens con permiso **Write**.
5. En GitHub, en este repositorio: *Settings → Secrets and variables → Actions*:
   - pestaña *Secrets* → *New repository secret*: `HF_TOKEN` con el token del paso 4.
   - pestaña *Variables* → *New repository variable*: `HF_SPACE` con `tu-usuario/canto`.
6. En la pestaña *Actions* del repositorio, abrí *Publicar en Hugging Face* → *Run workflow*. Desde ahí se actualiza sola cada vez que cambia el código.

Después se abre en `https://tu-usuario-canto.hf.space` (abrila en esa dirección directa, así el navegador deja usar el micrófono). Te pide usuario y clave: el usuario puede ser cualquiera y la clave es la de `CANTO_CLAVE`.

## Por qué conviene la versión de la compu

Separar la voz necesita bastante fuerza de cálculo, y YouTube bloquea la descarga desde servidores en la nube. Corriéndola en cada compu anda más rápido, gratis y con links de YouTube.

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
