# Reconocimiento matrona · Cronograma del proceso

Webapp trilingüe (**ES / DE / EN**) para planificar el reconocimiento profesional de una matrona
formada en Alemania que quiere ejercer en España (Tenerife). El proceso se muestra como un
**cronograma visual (un Gantt) editable**: barras por tarea, fechas calculadas por
dependencias, y edición individual o importación masiva desde un `.md`. Está pensada para usarse
principalmente en el móvil, con una interfaz propia en pantallas pequeñas.

## Arrancar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # genera dist/ (estático, sin backend)
npm run preview  # sirve dist/ para comprobarlo
```

No hay servidor ni base de datos: el plan y las marcas se guardan en `localStorage`
(clave `matrona-plan-v3`) y el estado es 100 % estático, así que se puede publicar en cualquier
hosting de archivos (Vercel, Netlify, GitHub Pages, un bucket).

## Publicar en Vercel (con dominio propio)

La app es estática: `npm run build` deja `dist/` con rutas relativas (`base: './'`), y Vercel la
sirve tal cual con TLS y CDN global. No hay servidor ni base de datos que mantener; el plan Hobby es
gratuito para uso personal. `vercel.json` fija el framework, la carpeta de salida y las cabeceras de
caché (los `assets/` con hash son inmutables).

### 1. Subirla

**Sin GitHub (2 minutos, CLI):**

```bash
npx vercel login     # abre el navegador una vez
npx vercel --prod    # crea el proyecto y publica en <proyecto>.vercel.app
```

**Con Git (despliegue automático en cada push):**

1. Sube el proyecto a un repositorio de GitHub. Si va a ser público, quita `docs/previo/` del
   historial: contiene un CV personal y ya está en `.gitignore`.
2. En [vercel.com/new](https://vercel.com/new) importa el repo. Detecta Vite solo; comprueba que el
   build es `npm run build` y la salida `dist`.
3. Cada push a `main` publica producción; cada PR genera una URL de previsualización.

### 2. Dominio

El despliegue vive en **`timeline.gradiens.es`**, un subdominio de `gradiens.es` (que ya está en
Vercel y tiene el DNS en IONOS). En el proyecto de Vercel: **Settings → Domains → Add** y escribe
`timeline.gradiens.es`. Vercel indica el destino CNAME; se añade en IONOS
(**Dominios → gradiens.es → DNS**), sin tocar la raíz ni `www`, que siguen sirviendo la web de
Gradiens:

| Tipo | Nombre | Valor |
| --- | --- | --- |
| `CNAME` | `timeline` | el que muestre Vercel (`cname.vercel-dns.com`) |

El certificado se emite solo en cuanto propaga el DNS (minutos, a veces unas horas).

Si algún día se publica en la raíz del dominio haría falta además `A @ → 216.198.79.1` y
`CNAME www → cname.vercel-dns.com`; Vercel redirige el que no se elija como canónico.

### 3. ¿Hace falta Supabase?

No para publicar. El plan y las marcas se guardan en `localStorage` (`matrona-plan-v3`): cada
dispositivo tiene su copia. Para pasarla de uno a otro hay dos caminos sin servidor: exportar e
importar el `.md`, o usar «Compartir», que mete el plan en el fragmento de la URL. El fragmento no
se envía al servidor ni aparece en `Referer`; al abrir el enlace en otro dispositivo la app muestra
un resumen y solo sustituye la copia local si se confirma. El enlace no lleva el plan entero: como
el plan base ya viene en la app, lleva solo la fecha de inicio y las diferencias (tareas y fases
creadas, borradas o cambiadas) en un **delta binario compacto** (base64url, con gzip solo si
compensa). Así un enlace normal de progreso ronda los 40–90 caracteres en vez de los más de 10.000
del plan completo. El codificador comprueba que el delta se reconstruye exactamente antes de
ofrecerlo; si algo no encaja usa el delta JSON, y si el plan se ha alejado mucho del base, el plan
completo. Los enlaces antiguos (plan completo o delta JSON) se siguen leyendo.
Supabase solo tiene sentido si quieres que móvil y ordenador compartan **el mismo** plan en la nube:

- una tabla `plans` (`id`, `data jsonb`, `updated_at`, `user_id`), con RLS activado y Supabase Auth
  por enlace mágico; sin RLS, cualquiera con la `anon key` podría leer el plan;
- una capa de sincronización en `src/lib/store.ts`: cargar al abrir, guardar con debounce, fusionar
  por `updated_at`.

Es un cambio de arquitectura aparte, no un requisito del despliegue.

## Qué hace

- **Dos vistas del mismo plan**: Cronograma (el Gantt; por defecto en escritorio y en móvil) y
  lista compacta. En escritorio el conmutador está arriba a la derecha; en móvil, en la barra
  inferior.
- **Calendario automático**: cada tarea empieza cuando termina la última de la que depende
  (`schedule()` en `src/data/types.ts`, camino más largo sobre el grafo). Las tareas sin dependencia
  arrancan en el día 0 y se solapan.
- **Fecha de inicio** editable: todo el gráfico se recalcula a partir de ella.
- **Tres escalas** en escritorio: Compacta (todo el plan de un vistazo), Normal (se estira para
  ocupar el ancho disponible) y Detalle (siempre al menos el doble de ancha que Normal, con marcas
  de semana en el eje).
- **Edición por tarea**: título, descripción, responsable, aviso, fase, duración en días,
  dependencias, estado (pendiente / hecha / no aplica), información y enlaces. Los cambios se
  guardan solos: no hay botón de guardar.
- **Ficha de tarea a un clic**: cada fila se despliega con la descripción, la documentación
  necesaria (con checkboxes para marcar lo que ya se tiene), los enlaces y las relaciones
  «Depende de» / «Bloquea a».
- **Dependencias y bloqueos visibles**: el cronograma dibuja flechas entre tareas dependientes y las
  tareas bloqueadas aparecen rayadas y con candado; la vista de lista muestra una etiqueta
  «Bloqueada». En el editor, «Ajustar dependencias» muestra todas las tareas como opciones:
  las marcadas son las dependencias reales y el resto solo candidatas. La sección «Bloquea a»
  aparece como tarjeta destacada con el número de tareas que dependen de la abierta. El conmutador
  «Dependencias» oculta o muestra las flechas.
- **Alta de tareas y fases** sin salir de la interfaz.
- **Importar / exportar `.md`**: pegar texto o elegir archivo; exporta el idioma activo.
- **Enlace de traspaso**: «Compartir» genera una URL con el plan actual (fecha de inicio + delta
  binario compacto contra el plan base, en el fragmento; `src/lib/share.ts`). Al abrirla en otro
  dispositivo se muestra un resumen y se importa solo si se confirma; nunca pisa la copia local sin
  permiso. Es una foto fija: si sigues editando, vuelve a copiar el enlace. El enlace también sirve
  de copia de seguridad. Los enlaces antiguos (plan completo o delta JSON) se siguen leyendo.
- **Persistencia local automática** con «Restaurar plan» para volver al plan base.
- **Tres idiomas** de interfaz (ES/DE/EN). El plan por defecto está traducido a los tres; lo que se
  importa conserva los idiomas que traiga el archivo.

## En móvil

Por debajo de 720 px de ancho —o en pantallas bajas de hasta 960 px, como un móvil en horizontal— la
app cambia de piel; el escritorio no cambia. La interfaz móvil está pensada para el pulgar y para
leer el plan con un eje temporal claro:

- **Barra superior compacta** con el rango del plan, el progreso, el selector de idioma
  (ES/DE/EN, siempre visible), el botón de compartir y un menú «⋯» (fecha de inicio, importar /
  exportar / compartir / restaurar). El botón de compartir (icono estándar) está siempre a la vista,
  no escondido en el menú.
- **Navegación inferior** fija: Cronograma · nueva tarea · Lista.
- **Cronograma real, con un solo eje temporal**. La columna de tareas queda congelada a la izquierda
  (156 px por defecto en vertical y 210 px en apaisado) y el gráfico se desplaza en horizontal sobre
  el eje de meses; el mes que se está viendo se ancla al borde izquierdo y la línea de hoy cruza todo
  el gráfico. Tres escalas (**Plan / Mes / Semana**), flechas de dependencia que se pueden ocultar y
  un botón **Hoy**. Los nombres se pueden plegar para dejar solo el gráfico. Al tocar una fila o una
  barra se abre la ficha; las fases se pliegan desde su cabecera y llevan una barra resumen.
- **Divisor ajustable**: arrastra la línea vertical entre los nombres y el gráfico (o usa las flechas
  del teclado) para darle el ancho que quieras, entre 96 y 320 px; el ancho elegido se guarda en el
  navegador y se respeta al recargar y al girar. La columna de serie se adapta sola a la orientación.
- **Giro de pantalla**: al pasar a apaisado se mantiene la interfaz móvil, se usa una columna de
  nombres más ancha (210 px) y el Gantt gana mucho ancho; el cambio es inmediato, sin recargar. Se
  respetan los `safe-area-inset` del notch en las barras, el gráfico y las hojas.
- **Lista** agrupada por fases, con filtros Todas / Pendientes / Hechas / Bloqueadas, casillas
  táctiles de 44 px y cabeceras de fase que se quedan fijas al hacer scroll.
- **Ficha de tarea** en hoja inferior: estado, fechas, duración, bloqueo, descripción,
  documentación (checkboxes verdes), enlaces y relaciones, con un botón directo para completarla.
- **Editor** en hoja inferior casi a pantalla completa: campos de 16 px (sin zoom en iOS), estado,
  duración, fase y dependencias; se guarda solo.
- **Hojas** con asa: se cierran tocando fuera, con la X o arrastrando hacia abajo. Respetan
  `safe-area-inset` y el gesto de scroll no se pelea con el de la página.

## Formato del Markdown

El importador acepta el documento bilingüe del expediente (parte española + parte alemana) y
fusiona ambas versiones por número de tarea. El diálogo «Importar .md» muestra esta misma
explicación y permite insertar una plantilla de ejemplo en el cuadro con un clic. Estructura mínima:

```md
## FASE 1 — Identificar las autoridades competentes

### Tarea 1.1 — Identificar la autoridad alemana competente
- **Descripción:** Localizar el Landesamt, Regierungspräsidium o Bezirksregierung.
- **Responsable:** Tú
- **Duración:** 3 días
- **Depende de:** Tarea 1.0
- **Estado:** Pendiente
- **Aviso:** Sin oficina federal única.
- **Documentación necesaria:**
  - [ ] Bundesland del título
  - [x] Pasaporte vigente
- **Recursos:** <https://verwaltung.bund.de/>
```

También entiende `## PHASE n — …`, `### Aufgabe n.n — …`, `**Beschreibung:**` y los sinónimos
habituales (`Responsable/Verantwortlich`, `Estado/Status`, `Duración/Dauer`, `Recursos/Quellen`…).
Para las dependencias acepta `Depende de` o `Bloqueada por`; para la documentación, `Documentación
necesaria` o `Información necesaria`. Las etiquetas que no reconoce no se pierden: se añaden a la
lista de información de la tarea.

Reglas del importador:

- Si el documento **declara dependencias**, se respetan tal cual (permite tareas en paralelo). De
  ellas salen tanto los bloqueos como las flechas del cronograma.
- Si **no declara ninguna**, las tareas se encadenan en orden dentro de cada fase, y cada fase
  empieza al terminar la anterior. Evita que 20 tareas caigan todas en el día 0.
- Duración por defecto: 3 días.
- `Estado: Pendiente | Hecho | No aplica` (y sus equivalentes alemanes/ingleses).
- En `Documentación necesaria`, `- [x]` marca un documento conseguido y `- [ ]` uno pendiente. El
  exportador escribe los checkboxes en ambos sentidos, así que se conservan al reimportar.

El exportador genera ese mismo formato, así que el ciclo exportar → editar → importar funciona.

## Estructura

```
src/
  data/
    types.ts        modelo, pick() de traducciones, schedule(), fechas
    defaultPlan.ts  plan base (21 tareas, 5 fases, ES/DE/EN)
    ui.ts           textos de interfaz en los tres idiomas
  lib/
    markdown.ts     parser + exportador
    store.ts        estado, localStorage, mutaciones
    useIsMobile.ts  conmutador de interfaz (<= 720 px, o pantallas bajas <= 960 px)
    mobileTimeline.ts bloques de fase, meses y semanas del cronograma móvil
  components/
    Toolbar.tsx     cabecera: vistas, idioma, fecha, acciones
    Gantt.tsx       cronograma de escritorio, escalas, flechas de dependencia, línea de hoy
    TaskList.tsx    vista de lista
    TaskDetail.tsx  ficha desplegable: documentación, enlaces y relaciones
    Drawer.tsx      editor de tarea / fase (autoguardado)
    ImportDialog.tsx
    mobile/
      MobileChrome.tsx   barra superior y navegación inferior
      MobileTimeline.tsx Gantt móvil: columna congelada, eje temporal, escalas y flechas
      MobileTaskList.tsx lista con filtros y casillas táctiles
      MobileTaskSheet.tsx ficha de tarea en hoja inferior
      MobileMenu.tsx      idioma, fecha de inicio, importar / exportar / restaurar
      MobileSheet.tsx     hoja inferior con asa, arrastre y cierre
  styles/app.css    sistema visual (glass + azul grisáceo)
  styles/mobile.css capa móvil (solo < 720 px)
```

### Modelo de datos

```ts
Task {
  id: string;
  phaseId: string;
  title: { es?: string; de?: string; en?: string };
  description?, owner?, warning?: mismo formato;
  durationDays: number;      // 0 = hito (rombo)
  dependsOn: string[];
  status: "pending" | "done" | "skipped";
  info?: { es?… }[];
  links?: { label, url }[];
}
```

`pick(text, lang)` devuelve el idioma pedido y, si falta, el primero disponible. Por eso un plan
importado solo en español sigue siendo usable con la interfaz en alemán.

## Decisiones de diseño

- **Azul grisáceo + glass**: fondo fotográfico (Unsplash, 2400 px) con velo frío y paneles
  `backdrop-filter: blur(26px)`. Si el navegador no soporta `backdrop-filter`, un `@supports` cambia
  a fondo sólido legible.
- **Cronograma (Gantt) en lugar de checklist**: pedías ver el proceso entero de un vistazo y
  editarlo; el cronograma añade la dimensión temporal que el checklist ocultaba. La lista sigue
  disponible para consultar y marcar tareas.
- **Gantt móvil con nombres congelados**: un Gantt en 390 px no necesita renunciar a su eje; necesita
  que el eje sea único y navegable. La columna de tareas se congela, el gráfico se desplaza en
  horizontal y se ofrecen tres escalas (Plan, Mes, Semana), con el mes visible anclado al borde. Es el
  patrón de las apps que llevan el Gantt al teléfono (SmartSuite, Quire, Wrike, Ganttly); el botón de
  nombres permite plegar la columna. Además, el divisor es arrastrable (96-320 px) y el ancho se
  recuerda, para que cada uno lea los nombres a su gusto. Se descartaron las tarjetas por fase:
  ganaban en nombres pero perdían la comparación temporal y las dependencias, que son la esencia del
  Gantt.
- **Ancho ajustado**: en escala Normal el gráfico se estira para mostrar el plan completo sin scroll
  horizontal; Compacta y Detalle son elecciones explícitas.
- **Rampa de fases cálida → azul**: terracota, ocre, verde, turquesa y el azul de la app, en el orden
  del proceso. El rojo de «Hoy» queda cerca del extremo cálido y el azul final coincide con el acento
  de la interfaz.
- **Tipografía**: Inter (400/500/600/700), cifras tabulares para fechas y duraciones.

## Corrección jurídica incorporada

El documento de partida decía «4 meses y silencio negativo». La verificación con fuentes oficiales
indica otra cosa y la app lo refleja en la tarea 4.3:

- **3 meses** de plazo legal (art. 70.2 del RD 581/2017; el plazo de 4 meses es de otros capítulos).
- **Silencio positivo** (art. 26 del RDL 8/2011), confirmado por las SSTS 1216/2025 y 1259/2025.
- La ficha del procedimiento SIA 085038 sigue publicando 4 meses y silencio negativo: está
  desactualizada. Conviene guardar la fecha exacta de presentación.

Otras correcciones menores: RETUEX ahora en `retuex.sanidad.gob.es/retuex/#/es/unioneuropea`, no
hay tasa estatal por el procedimiento, y la apostilla no es obligatoria para documentos de la UE
(la traducción jurada sí).

## Limitaciones conocidas

- El export `.md` escribe **solo el idioma activo**; al reimportar, ese texto sustituye al plan.
- Importar un plan que no declare dependencias lo vuelve secuencial por fases (heurística, editable
  después).
- Sin backend: dos navegadores no comparten plan. Para llevarlo de uno a otro, exporta e importa.
- La foto de fondo se carga de Unsplash; sin red queda el degradado azul grisáceo de respaldo.

## Verificación

- `npm run build` sin errores de TypeScript.
- Probado en navegador a 1440×900, 390×844, 320×700 y 844×390 (también girando de vertical a
  apaisado sin recargar): cronograma de escritorio y Gantt móvil (Plan / Mes / Semana, nombres y
  dependencias conmutables, scroll horizontal con etiquetas y mes congelados, ancho de columna
  arrastrable y persistente), lista, tres idiomas, marcado de tareas con persistencia, ficha en hoja
  inferior, editor, importación del `.md` bilingüe (5 fases / 21 tareas) y ajuste sin desbordamiento
  horizontal.
