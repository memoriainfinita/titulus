# Guía de titulus

Cómo se usa titulus para montar los títulos de crédito de un vídeo. El [README](../../README.md) lista todo lo que hace la app; esta página es un recorrido corto.

Abre https://memoriainfinita.github.io/titulus/. Todo se hace en el navegador: el proyecto vive en el cliente y nada se sube a ningún servidor.

## La pantalla

![titulus con el proyecto de ejemplo: la lista de créditos a la izquierda, la vista previa en el centro y la configuración a la derecha](img/editor.png)

- **Créditos**, a la izquierda: la lista de ítems, que se reordenan arrastrando. **Añadir crédito** añade uno; **Ejemplo** carga el proyecto de muestra; **Vaciar lista** borra todo
- **Vista previa**, en el centro: con la línea de tiempo debajo y los botones Pausar, Reiniciar, Bucle, Guía (márgenes seguros), Respetar (que los márgenes seguros limiten el contenido) y Pantalla completa
- **Configuración**, a la derecha: lo que afecta a todo el proyecto, o a un ítem si lo seleccionas

El nombre del proyecto está arriba, sobre la vista previa, con **Importar** y **Proyecto** (exportar como JSON).

Arriba a la derecha están **Deshacer** y **Rehacer** (Ctrl+Z y Ctrl+Mayús+Z), que cubren todo el proyecto: textos, ajustes, importar, vaciar la lista o aplicar un preset. Al lado, los presets, la disposición de los paneles, el idioma (español o inglés) y el tema.

El proyecto se guarda solo en el navegador. Si lo abres en dos pestañas, la segunda avisa y no guarda; **Editar en esta** pasa el proyecto a esa pestaña.

### Mover los paneles

Arrastra la pestaña de un panel para ponerlo al lado de otro, juntarlos en pestañas o dejarlo flotando; arrastra la línea entre dos paneles para cambiar su tamaño. Con el teclado, **Mover…** está en el menú de cada pestaña (clic derecho o Mayús+F10). Desde ahí, la vista previa puede ir también a una **ventana aparte**, por ejemplo en otra pantalla; al cerrarla vuelve a su sitio.

**Disposición**, arriba, guarda disposiciones con nombre, las exporta y vuelve a la de fábrica. La que dejes se conserva en el navegador. En una ventana estrecha o un móvil se ve un panel cada vez, con las pestañas abajo.

## Elegir el modo

En «Modo de crédito» hay dos estilos:

- **Scroll**: los créditos suben de abajo arriba, como el final de una película
- **Aparición**: los elementos aparecen uno a uno con una animación (fundido, deslizar, zoom, desenfoque o máquina de escribir), con revelado línea a línea opcional

![El modo Aparición, elegido en la configuración](img/aparicion.png)

## Escribir los créditos

Cada ítem de la lista es un texto, un espacio, un separador, un logo o una imagen fija. Selecciona uno y la configuración de la derecha pasa a **Item**: ahí editas su texto, con fuente, tamaño, negrita, cursiva y color por fragmento, y puedes cambiar solo para él la alineación, la sombra, el desenfoque o la animación. **Global** vuelve a lo común.

![Un ítem seleccionado: su texto, su estilo y su sombra, con «global» donde hereda del proyecto](img/item.png)

Donde un campo dice «vacío = global», dejarlo vacío significa que usa el valor del proyecto.

Al pegar un texto de varias líneas, cada una entra como una línea del crédito, sin el formato de origen.

### Imagen fija

En el modo scroll, una **Imagen fija** no se desplaza con los créditos: aparece cuando su sitio en la lista llega al centro de la pantalla. Se elige su posición, su tamaño, cuánto dura, el fundido y si va delante o detrás del texto.

## Fuentes y estilo

Bajo **Global**: el formato del escenario (16:9, 21:9, 4:3, 9:16, 1:1 o **Personalizado**, con el ancho y el alto en píxeles), la fuente (de Google Fonts, del sistema o un archivo tuyo, con **Gestionar fuentes**), el tamaño, los colores y el fondo, las sombras y la viñeta, la alineación y los separadores.

En el modo scroll, la **Velocidad** decide la duración, y la **Pausa final** se añade detrás con el fondo solo, también en el vídeo. Con la pausa a 0, el vídeo acaba en cuanto salen los créditos.

## Presets

El botón **Presets** de arriba ofrece estilos hechos (Cine clásico, Moderno minimal, Cine épico, Neón retro, Documental, Elegante caligráfico) y **Guardar actual…** para guardar el tuyo en el navegador. Los hechos cambian la letra, los colores y los efectos, y respetan el modo, el formato, la velocidad y la imagen de fondo. Los tuyos guardan y reponen toda la configuración.

![El menú de presets: seis estilos hechos, «Mis presets» y Guardar actual](img/presets.png)

## Exportar el vídeo

**Exportar vídeo** abre el diálogo de exportación.

![El diálogo de exportación: motor, formato, fps, resolución y calidad](img/exportar.png)

- **Motor**: *WebCodecs* (solo MP4), *FFmpeg* (MP4 o WebM; más lento, descarga unos 30 MB la primera vez) o *Captura única* (el más rápido; solo modo scroll y MP4). El diálogo desactiva los que tu navegador no admite
- **Formato**: MP4 (H.264) o WebM (VP8); **FPS**: 24, 30 o 60; **Resolución**: de ×1 a ×3 sobre el escenario; **Calidad**
- La exportación captura el vídeo cuadro a cuadro, así que tarda en proporción a la duración y el navegador debe seguir abierto y en primer plano
- Cerrar el diálogo cancela la exportación
- Si una fuente del proyecto no se puede descargar, la exportación se para y lo dice; **Exportar igualmente** sigue con otra letra

### Exportar solo un tramo

Para revisar un cambio sin exportar todo: lleva la línea de tiempo al principio del tramo y pulsa **Entrada**; llévala al final y pulsa **Salida**. El tramo queda marcado sobre la línea y el diálogo de exportación ofrece **Solo el tramo marcado**. La X junto a los botones lo quita.
