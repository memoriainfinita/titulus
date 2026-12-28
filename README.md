# titulus

Generador de títulos de crédito para vídeo. Se edita en vivo con vista previa y se exporta a vídeo desde el propio navegador. Sin servidor: todo el estado vive en el cliente. En español e inglés.

**[Abrir la app](https://memoriainfinita.github.io/titulus/)** · **[Guía de uso](docs/guide/README.md)**

![titulus con el proyecto de ejemplo cargado: la lista de créditos a la izquierda, la vista previa en el centro y el inspector a la derecha](docs/titulus-demo.png)

## Modos

- **scroll**: los créditos se desplazan, estilo final de película.
- **appearing**: los elementos aparecen uno a uno con animación (fade, slide, zoom, blur, typewriter), con revelado línea a línea opcional.

## Funciones

- Items de texto rico (fuente, tamaño, negrita, cursiva y color por fragmento), espaciadores, separadores, logos e imágenes fijas sobre el scroll.
- Configuración global y override por item: alineación, mayúsculas, sombra, blur, animación, pausa, velocidad de tecleo, ancho de caja, salto de línea.
- Fuentes: Google Fonts, fuentes del sistema y archivos propios (ttf/otf/woff/woff2).
- Escenario con relaciones 16:9, 21:9, 4:3, 9:16, 1:1 o a medida; márgenes seguros como guía o como límite del contenido.
- Línea de tiempo con scrub, salto por item y resalte del item activo en la lista.
- Presets integrados (letra, colores y efectos) y presets propios (toda la configuración, guardados en el navegador).
- Deshacer y rehacer todo el proyecto, incluidos importar, vaciar la lista y aplicar un preset.
- Si el proyecto está abierto en dos pestañas, guarda solo una y la otra avisa.
- Proyecto exportable e importable como JSON.
- Tres motores de exportación: WebCodecs (H.264, por hardware si lo hay, solo MP4), FFmpeg (FFmpeg-wasm, MP4 o WebM) y Captura única (captura el scroll una vez y lo desplaza; solo scroll y MP4). El diálogo comprueba qué soporta el navegador y, sin WebCodecs, usa FFmpeg.
- Exportación de la pieza entera o de un tramo, a MP4 o WebM, con resolución por multiplicador (x1 a x3), fps a elegir, cronómetro y ETA, y destino de guardado a elegir (File System Access API en Chrome/Edge; descarga automática en el resto).

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui · Zustand · TipTap · framer-motion · html-to-image · Mediabunny (WebCodecs) · FFmpeg-wasm · Vitest.

## Arranque

Requiere Node.js (probado con v24) y pnpm (probado con v11).

```bash
pnpm install
pnpm dev
```

App en http://localhost:3000. En Windows, `dev.ps1` hace lo mismo desde cualquier directorio.

Los builds nativos (sharp, etc.) se autorizan en `pnpm-workspace.yaml` (`allowBuilds`).

## Scripts

| Comando | Qué hace |
|---------|----------|
| `pnpm dev` | servidor de desarrollo |
| `pnpm test` / `pnpm test:run` | tests con Vitest |
| `pnpm lint` / `pnpm typecheck` | eslint / TypeScript |
| `pnpm build` | build de producción |
| `EXPORT=true pnpm build` | export estático en `out/` bajo `/titulus`, para GitHub Pages |

## Estructura

- `src/app/page.tsx`: cabecera y área de trabajo. `src/components/Workspace.tsx` monta los tres paneles (créditos, vista previa y configuración) en un dock de tessellae.
- `src/lib/dock/`: paneles y disposiciones de fábrica del dock. `vendor/`: los paquetes de tessellae.
- `src/components/credit/`: lista, preview, inspector, gestor de fuentes, diálogo de exportación, escenas de scroll y aparición, editor de texto rico.
- `src/lib/credit/`: tipos, store (Zustand, persistido en IndexedDB), historial de deshacer, reparación de datos importados, módulos puros de lógica (geometría de scroll, duraciones, resolvers de estilo, texto rico) y motores de exportación (`useVideoExport.ts` elige entre `webcodecsExport.ts`, `stripExport.ts` y la ruta FFmpeg).
- `src/lib/i18n/`: los textos de la interfaz, un archivo por idioma.
- `src/components/ui/`: componentes de shadcn/ui.
- `docs/guide/`: la guía de uso. `scripts/screenshots.mjs` regenera sus capturas y la de este README.
- `patches/`: parche de `@ffmpeg/ffmpeg` para que compile con Next 16.5.
- `docs/superpowers/`: specs y planes de las features implementadas.

## Conexiones externas

La app no envía datos del usuario a ningún sitio. Contacta con terceros solo para descargar recursos: `unpkg.com` (core de FFmpeg-wasm, solo al exportar con el motor FFmpeg) y `fonts.googleapis.com` / `fonts.gstatic.com` (Google Fonts: al abrir la app, las de la lista de fuentes del proyecto, que de fábrica trae varias; al ver el catálogo, las muestras; y al exportar).

## Licencia

GPL-3.0. Ver `LICENSE`.

## Credits

Desarrollado por [@memoriainfinita](https://github.com/memoriainfinita) con la asistencia de Claude (Anthropic).
