# TITULUS — state

Lo que ya pasó está en `state-history.md`.

## Proyecto
- **Fase:** publicado.
- TITULUS (titulus, -i: inscripción, rótulo, título). Generador de títulos de crédito para vídeo. Nombre elegido 2026-09-13; hasta entonces "Credit Titles Studio" / "credits app".
- Origen: app generada por z.ai, descargada como `.tar`. El `.tar` original y el backup del git de z.ai están en `.archive/zai/` (ignorado).
- Repo publico `memoriainfinita/titulus`. App desplegada en GitHub Pages: https://memoriainfinita.github.io/titulus/ (workflow `.github/workflows/pages.yml`, se despliega en cada push a `main`).

## Status
- **Retomar por:** nada a medias; lo siguiente se elige del TODO.
- README, guía e imagen de portada al día con la v0.2.0 (2026-12-28), subidos y desplegados.

## Stack
- Next.js 16.5.3 (Turbopack), React 19, TypeScript, Tailwind 4, shadcn/ui, Zustand, html-to-image + dos codificadores de vídeo: Mediabunny (WebCodecs) y FFmpeg-wasm. Estado en cliente (Zustand + IndexedDB); sin backend.
- Gestor: pnpm 11.1.1 (Node v24.9.0). Diseñado originalmente para Bun (no instalado en esta máquina).

## Arranque
- `pnpm install` (requiere builds aprobados, ver Patterns) → `pnpm dev`.
- Dev server: http://localhost:3000.

## Arquitectura
- 3 paneles en un dock de tessellae (`src/components/Workspace.tsx`, cargado sin SSR desde `page.tsx`): `CreditEditor` (izq), `CreditPreview` (centro), `InspectorPanel` de `ConfigPanel.tsx` (der). Definición en `src/lib/dock/dock.ts`, textos en español de `@tessellae/dom/messages/es`. La disposición se guarda en su propia base IndexedDB, `titulus-layout`. Por debajo de 900 px, un panel cada vez.
- tessellae va en `vendor/*.tgz` (0.2.1, hechos con `pnpm pack` desde la etiqueta `v0.2.1`), con `overrides` en `pnpm-workspace.yaml`. Solo la vista previa puede ir a una ventana aparte: los menús y diálogos de Radix se abren en el `body` de la principal.
- El escenario oculto de exportación cuelga del `body` (portal), no del panel: el dock no pinta los paneles ocultos.
- Lógica de créditos en `src/lib/credit/` y `src/components/credit/`. Modos: `scroll` y `appearing`.
- Estado real en cliente con Zustand, persistido en IndexedDB (base `titulus`, clave `titulus-store`) por el adaptador `persistStorage.ts`.
- Tipo de item `overlay` ("Imagen fija", solo modo scroll): marcador de altura 0 en la lista; aparece cuando el marcador llega al centro del escenario. Lógica pura en `overlay.ts`.
- Exportación de vídeo: `useVideoExport.ts` elige motor según `ExportOptions.engine`; el diálogo lo muestra como selector "Motor".
  - WebCodecs (`webcodecsExport.ts`): por frame `toCanvas` → canvas intermedio de dimensiones pares → Mediabunny `CanvasSource` (H.264 `avc`, `prefer-hardware`) → MP4 en `BufferTarget`. Solo MP4. Soporte comprobado al abrir el diálogo (`canEncodeVideo`).
  - FFmpeg (FFmpeg-wasm, en `useVideoExport.ts`): por frame `toPng` → MEMFS → libx264 (MP4) o VP8 (WebM). MP4 o WebM. Carga el core desde unpkg.
  - Compartido: `fontEmbed.ts` (`createFrameFontEmbedder`: CSS de Google Fonts con data URLs + `@font-face` de fuentes subidas; por frame incrusta solo las caras que usa, vía `fontSubset.ts`), `exportSettings.ts` (dimensiones pares, calidad → nivel Mediabunny, timing por frame).
  - Tramo: `ExportOptions.range` (fracciones 0-1 de la línea de tiempo, o null). `frameWindow` elige los frames del export completo que caen entre entrada y salida y `frameProgress` da el progreso de cada uno; los tres motores recorren esa ventana.
  - Captura única (`stripExport.ts`, solo scroll y MP4): pone `exportProgress` a `null` para tener el escenario sin recorte, captura el bloque `[data-scroll-content]` en trozos de 4096 px con `toCanvas`, compone por frame fondo > imágenes fijas detrás > trozos desplazados (`y` redondeado al píxel) > viñeta > imágenes fijas delante, y codifica igual que WebCodecs.
- Escenario: `stageWidth`/`stageHeight` son el tamaño de maquetación en px; `stageRatio` solo gobierna el desplegable (5 formatos fijos + `custom`). `stage.ts`: `clampStageDimension` (160-4096, par) y `aspectRatioLabel`.

- Deshacer general (`history.ts`, 100 pasos): `store.ts` se suscribe a sí mismo y guarda el proyecto anterior por referencia. Los cambios seguidos del mismo campo (arrastrar un slider, escribir) son un paso. TipTap va sin historial propio. `data-own-undo` en un campo le deja su Ctrl+Z (borradores y buscadores).
- Una sola pestaña guarda (`tabLock.ts`, Web Locks + BroadcastChannel). `useSaveStatus` dice por qué no se guarda y `SaveBanner` lo muestra.
- Datos de fuera (JSON importado, estado guardado) pasan por `sanitize.ts`: lo que no vale cae a su valor por defecto. Un campo nuevo en `CreditItem` o `CreditConfig` con valores cerrados va también ahí; en `CreditItem`, todos, o se pierde al importar y al recargar.
- Tiempos de exportación: `PieceTiming` = lo que recorre la línea de tiempo (`play`) más la cola quieta (`hold`, la pausa final del scroll). El progreso de cada frame sale de su instante, no de su número.
- Aparición: el turno de un item (`getAppearSlotDuration`) es entrada + pausa + salida; la salida dura lo que la entrada.
- Idiomas: `src/lib/i18n/{es,en}.ts`, con los mismos campos por tipos. En componentes `useMessages()`, fuera `messages()`. La página se prerenderiza en español.
- Nombres accesibles: `Field`/`FieldRow` (`ui/field.tsx`) dan su etiqueta a los controles que llevan dentro.

## Patterns
- [pnpm] Builds nativos (sharp, swc, parcel/watcher, etc.) se aprueban en `pnpm-workspace.yaml` con `allowBuilds: <pkg>: true`. El bloque `"pnpm"` de `package.json` no lo lee pnpm 11. Confirmed 2026-06.
- [windows] Scripts npm con `| tee` fallan al lanzarse con pnpm en Windows (cmd.exe no tiene `tee`). Confirmed 2026-06.
- [pnpm] En CI, `pnpm install --frozen-lockfile` aplica `minimumReleaseAge` (pnpm 11): rechaza un lockfile con paquetes publicados hace menos de ~24 h (`ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`), aunque en local `pnpm add` los instaló sin quejarse. Al añadir una dependencia, fijar una versión con al menos un día de publicada (`npm view <pkg> time`); no desactivar la política. Confirmed 2026-09.
- [export] El coste por frame lo domina la captura DOM, no el codificador: html-to-image mete `fontEmbedCSS` en el SVG de CADA frame y el navegador lo re-decodifica al cargarlo como imagen. Con el CSS completo de Google Fonts (10 familias, ~9 MB en data URLs) la carga del SVG costaba ~670 ms/frame. Incrustar solo las caras usadas lo lleva a ~100 ms. Medir con instrumentación de `HTMLImageElement.src`/`load` antes de culpar al encoder. Confirmed 2026-09.
- [persist] Logos, fuentes subidas e imágenes van como data URL dentro del proyecto: `localStorage` (~5 M caracteres por origen, también en Firefox) se llena y cada guardado falla con `QuotaExceededError` en silencio, con la app funcionando en memoria. Por eso el proyecto va en IndexedDB. Para medir un `localStorage`: `Object.keys(localStorage).map(k => [k, localStorage.getItem(k).length])`. Confirmed 2026-09.
- [dev] Editar `store.ts` con la app abierta recarga el store por HMR: la pestaña pierde lo que no se hubiera guardado. Antes de tocar el store o la persistencia, exportar el JSON del proyecto. Confirmed 2026-09.
- [react] Componentes: leer el store con selector (`useCreditStore((s) => s.x)` o `useShallow` para varios campos), nunca `useCreditStore()` a secas: suscribe al store entero y cualquier cambio efímero (`activeItemId`, `seekTarget`) re-renderiza toda la UI. Para medir tirones: playwright-core con Chrome headless, deltas de `requestAnimationFrame` y un `MutationObserver` que marque el evento sospechoso; cruzar los frames lentos con esas marcas. Confirmed 2026-09.
- [export] html-to-image copia el nodo entero en cada frame: todos los items del scroll, visibles o no, con sus imágenes y los estilos calculados de cada nodo (~10 KB por nodo). El coste por frame sigue al tamaño del SVG, no al encoder. Para diagnosticar, interceptar el setter de `HTMLImageElement.src` y medir el tamaño y la carga del `data:image/svg+xml`, y desglosar su contenido por tipo de data URL y por atributos `style`. Confirmed 2026-09.
- [export] Verificación sin la extensión de Chrome: `playwright-core` en el scratchpad con `channel: "chrome"` (Chrome instalado), `showSaveFilePicker = undefined` por `addInitScript` para forzar la descarga, y `ffprobe`/`ffmpeg -lavfi ssim` sobre el MP4. Para cargar un proyecto de prueba, sembrar `localStorage["titulus-store"]` con `addInitScript` en una página nueva: escribirlo y recargar no sirve, la app lo sobrescribe. Confirmed 2026-09.
- [export] `html-to-image` aplica `width`/`height` al clon y después las propiedades de `style` (`apply-style.js`): un bloque alto se captura por trozos con `height` del trozo y `style.transform: translate3d(0, -top, 0)`, y el clon entero sigue presente, así que sombras y blur no se cortan en las uniones. Confirmed 2026-09.
- [editor] `CreditPreview.tsx` tiene saltos de línea CRLF y el resto de componentes LF: un script de sustitución exacta con `\n` no casa en ese archivo. Leerlo con `newline=""` y adaptar los saltos al del archivo. Confirmed 2026-09.
- [export] Límites de WebCodecs medidos en Chrome con Intel HD 530: H.264 por hardware hasta 3840×2160, por software hasta 4096×2160; por encima rechaza con cualquier nivel (5.2 o 6.2), así que WebCodecs y Captura única quedan desactivados. VP9 por software hasta 8192×4320; AV1 por software al menos hasta 11520×7680; HEVC nada. FFmpeg-wasm sí exporta H.264 a 5760×3840 (High, nivel 6.0), a ~2,7 s por frame. Confirmed 2026-09.
- [export] En el clon de html-to-image, `left` y `marginLeft` pasados en `style` no tienen efecto sobre un nodo absoluto; `position: "static"` sí. Confirmed 2026-09.

- [dock] pnpm en Windows escribe `file:vendor\...` en `package.json` y el lockfile al añadir un `.tgz`, y eso falla en el CI de Linux: cambiarlo a `/` y comprobar con `CI=true pnpm install --frozen-lockfile`. Confirmed 2026-12.
- [dock] Código que mira el DOM desde la vista previa: usar el `window` del panel, no el global, y nada de `instanceof` (una ventana aparte tiene otras clases). Confirmed 2026-12.
- [export] El codificador VP9 de ffmpeg.wasm (core 0.12.6 y 0.12.10, un solo hilo) revienta con cualquier ajuste («memory access out of bounds», «null function»): el WebM va en VP8. Confirmed 2026-12.
- [build] Next 16.5 no compila `new Worker(new URL(<variable>))` de `@ffmpeg/ffmpeg`: parche en `patches/` con `turbopackIgnore`. Tras añadir un parche, `pnpm install` dice «Already up to date» y no lo aplica: `--config.optimisticRepeatInstall=false`. Confirmed 2026-12.
- [pnpm] `pnpm update` en Windows reescribe los `file:vendor/` con `\`, en `package.json` y en el lockfile. Mismo arreglo que al añadir un `.tgz`. Confirmed 2026-12.
- [tests] Un `ClipboardEvent` sintético llega sin datos en Firefox: para probar el pegado, copiar de un `textarea` y pegar con el teclado. Confirmed 2026-12.

## TODO

### Dock tessellae
- [ ] Probar con un lector de pantalla.

### Capturas de la documentación
- [ ] `scripts/screenshots.mjs` (imagen del README y las de la guía) se colgó en dos de cinco pasadas el 2026-12-28; en una, las capturas ya estaban hechas y lo que no terminó fue el cierre de Firefox. Causa sin confirmar: la CPU estaba al 100 % por otra sesión. Lanzarlo con `timeout` y, si se cuelga, mirar si los PNG ya están escritos. Reescribe también los de `docs/guide/img`: si la interfaz no ha cambiado, `git restore docs/guide/img`.

### Auditoría 2026-07-02 (hallazgos pendientes)
- [ ] Importar un CSV/TXT y parsearlo a items (entrada masiva de créditos). Pedido 2026-06-25, fuera del spec del inspector. Mitiga la regresión aceptada de tener que escribir el texto item a item en el inspector.

### Investigar / features pendientes (pedidos 2026-06-22)
- [ ] Probar la exportación en Safari. En Chrome y Firefox, los tres motores y el WebM salen a la velocidad configurada (2026-12-27, 640×360, 5 s). El MP4 de Firefox por WebCodecs hace que ffmpeg avise («sps_id 1 out of range», «too many reference frames») aunque lo decodifica: sin saber si afecta a algún reproductor.
- [ ] Motor WebCodecs: tras el arreglo quedan ~220 ms/frame (medido: 1145 frames en 255 s). Captura aislada ~100 ms; el resto sin desglosar (dos RAF, espera de 16 ms, re-render de React, `add()`). Siguiente candidato si hace falta más velocidad: snapDOM o render directo a canvas (ver investigación de 2026-07-03).
- [ ] Privacidad / envío de datos a terceros. Revisión inicial 2026-06-22: sin analytics ni telemetría; `z-ai-web-dev-sdk` se eliminó (dependencia muerta, no se importaba). Únicas conexiones externas (GET, no envían contenido del usuario): `unpkg.com` (FFmpeg core, al exportar) y `fonts.googleapis.com`/`fonts.gstatic.com` (Google Fonts). Pendiente: auditoría más a fondo y decidir si self-hostear FFmpeg y fuentes para no contactar terceros.

### UX inspector (pedido 2026-07-04)
- [ ] Ver la posibilidad de reorganizar las opciones del inspector (globales y por item): hay muchos campos y cuesta navegarlos, aunque están bien ordenados. Brainstorming antes de tocar nada.

### Timeline: mejoras (pedidas 2026-06-24)
- [ ] Tooltip al pasar el ratón por la barra de tiempo (modo aparición) mostrando el contenido del item bajo el cursor. Mapear la posición X del ratón → fracción → item vía `itemProgressBounds`/`getVisibleItems`; render del texto del item en un tooltip.

### Exportación: gestión de archivos y feedback (pedidos 2026-06-24)
- [ ] Exportar a resoluciones de pantallas LED (p. ej. 5760×3840) de forma rápida: Captura única con VP9/AV1 si el reproductor lo acepta (pendiente de saber qué formatos admite). Hoy solo FFmpeg, ~80 min por minuto de vídeo. Sin probar: exports largos por memoria de FFmpeg.
- [ ] Videos generados siempre accesibles. Pedido 2026-06-24. Hoy el MP4 solo existe como `Blob` en memoria: tras exportar se dispara una descarga automática (`<a download>`, `ExportDialog.handleExport`) a la carpeta Descargas del SO y se pierde la referencia al cerrar el diálogo. Diseñar una galería/historial in-app de vídeos generados (p. ej. persistir blobs en IndexedDB como hace sequentia con sus proyectos) para re-descargar/previsualizar sin re-exportar. Relacionado con el TODO de elegir destino.
