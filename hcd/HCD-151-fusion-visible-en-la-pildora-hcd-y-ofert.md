# Fusión visible en la píldora HCD y oferta ACR/ADM tras ## Fusión

ID: HCD-151
Tipo: evolution
Carril: fast
Motivo: Vía rápida: decisiones ya fijadas con la persona en /plan (momento tras ## Fusión, ventana de opciones, subetapa animada); alcance cerrado

## Intención
Que el pie muestre una subetapa animada «◎ fusión» cuando el motor dirige a /hcd-fusion y que la oferta ACR/ADM llegue como una sola ventana de opciones tras escribir ## Fusión y antes de verify --stale


## Alcance
Incluido: (1) píldora: el estado HCD compartido del pie (`hcdState` en `extensions/gomemory-status.ts` y su copia en `extensions/gomemory-tasks.ts`) guarda también `next_action.skill`; cuando el motor dirige a `hcd-fusion` (sea cual sea la etapa informada; mem 2.77 informa `close`), `renderHcdRoute` dibuja la subetapa «◎ fusión» (el glifo late ◎↔◉; glifos cubiertos por las Nerd Fonts empaquetadas) entre verify y close con un brillo animado (estático con `NO_COLOR`) y un temporizador que solo vive durante la fusión. (2) oferta ACR/ADM: una regla de Pi que se entrega solo durante la fusión (línea extra de `piBlock` y un aviso `steer` único al entrar en la fusión). La skill `hcd-fusion` instalada (gomemory, §4 «Revisión externa») ya decide cuándo y qué se ofrece: solo si la fusión se ejecutó, una vez por unidad, con No (por defecto) · ADM · ACR · ACR+ADM. Pi fija solo la forma: una ventana `socratica_questions` (mode='decision') con el resultado de la fusión en el título y la nota de cada opción como descripción, sin repetirla en prosa, y la respuesta anotada en `Revisión externa:` de `## Fusión`; sin interfaz, la misma pregunta en texto. La lógica nueva vive en `extensions/lib/hcd-fusion.ts`.
Hogar canónico: `extensions/lib/hcd-fusion.ts` (detección, regla y dibujo de la subetapa).
Excluido: cambios en el motor `mem` y en las skills embebidas (`skills/`, deben coincidir byte a byte con gomemory, criterio de HCD-149); llevar la regla a la skill `hcd-fusion` de gomemory (otro repositorio, queda propuesto); cambiar el presupuesto de bytes de `piBlock` fijado en HCD-132 para el caso normal; operaciones git y release (gitlab-release).
Ajuste sobre /plan: la persona eligió preguntar «tras escribir ## Fusión» y las opciones ACR · ADM · ACR+ADM · Omitir. La prueba en Pi real mostró que la skill instalada ya define esa pregunta (§4) con otro orden, «No» por defecto y sin preguntar si la fusión se omitió; la primera regla la contradecía. Se alinea con la skill para no tener dos fuentes y Pi conserva solo la forma (ventana única).
Decisión que cambia: HCD-132 limitó `socratica_questions` a /plan, Socrática y hcd-clarify. La persona decidió en /plan (2026-12-22) ampliarla a la oferta ACR/ADM de la fusión; la ampliación solo se inyecta durante la fusión, así el bloque normal conserva el texto y el presupuesto de HCD-132.

## ¿Qué pasa si no lo hacemos?
Durante la fusión el pie sigue mostrando `● ver.` aunque el motor ya dirige a `/hcd-fusion`, y la persona no sabe qué paso corre. Ninguna skill ni el protocolo de Pi dicen cuándo ni cómo ofrecer ACR/ADM, así que el agente lo improvisa en prosa y el resultado es confuso.

## Alternativa más barata
Una línea fija en `piBlock` para ACR/ADM y una etiqueta estática en la píldora. Se descarta: la línea fija rompe el presupuesto de bytes de HCD-132 (quedan 17 bytes) y aparecería en todos los turnos aunque no haya fusión; y la persona eligió la subetapa animada en /plan.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Reproducir con una unidad de prueba en vía rápida (repo temporal) que, con todas las tareas en verde y sin `## Fusión`, el motor devuelve `next_action.skill: hcd-fusion` (la etapa observada en mem 2.77 es `close`) y deja de hacerlo con `## Fusión` vigente → `tests/hcd151-engine-fusion.sh`
- [x] 2. Añadir `next` (next_action.skill) al estado HCD compartido en tasks.ts y status.ts, incluido en la comparación al actualizar → `node --test tests/gomemory-hcd151-fusion.test.mjs`
- [x] 3. Crear `extensions/lib/hcd-fusion.ts` con `isFusionStep`, la regla de fusión y `paintFusionChip` (brillo que avanza según la hora; fijo con NO_COLOR) → `node --test tests/gomemory-hcd151-fusion.test.mjs`
- [x] 4. Hacer que renderHcdRoute muestre «✓ verify → ◎ fusión → ○ close» (fusión como subetapa activa entre verify y close) cuando el siguiente paso es hcd-fusion, sea cual sea la etapa informada, también en anchos compacto y mínimo, sin pasar del ancho → `node --test tests/gomemory-hcd151-fusion.test.mjs tests/gomemory-hcd116-footer.test.mjs`
- [x] 5. Añadir al pie un temporizador de animación que solo corra durante la fusión y se pare al salir de ella o al cerrar la sesión → `node --test tests/gomemory-hcd151-fusion.test.mjs`
- [x] 6. Entregar la regla ACR/ADM solo durante la fusión: línea extra de `piBlock` (el bloque normal conserva texto y presupuesto de HCD-132) y aviso `steer` único por unidad al entrar en la fusión → `node --test tests/gomemory-hcd151-fusion.test.mjs tests/gomemory-context.test.mjs`
- [x] 7. Comprobarlo en Pi real (tmux): píldora animada durante la fusión de una unidad de prueba y regla entregada → verificación manual con captura
- [x] 8. Registrar `extensions/lib/hcd-fusion.ts` en `tuiResources` del instalador para que se instale y figure en el manifiesto (sin él, status, tasks y context no cargan) → `go test ./pkg/installer -run '^TestHCD151FusionLibInstall$' -count=1`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-22 19:54 -05:00 · tarea 1 · verde · caducada · `bash tests/hcd151-engine-fusion.sh` (salida 0)
      stage=close next_action.skill=hcd-fusion
      tras ## Fusión: next_action.skill=hcd-close
- 2026-12-22 19:55 -05:00 · tarea 2,3,4,5,6 · rojo observado · caducada · `node --test tests/gomemory-hcd151-fusion.test.mjs` (salida 1)
        code: 'ERR_MODULE_NOT_FOUND',
        url: 'file:///Users/josegomezj/home/rcw/pi-gomemory/extensions/lib/hcd-fusion.ts'
      }
      Node.js v26.15.1
      ✖ tests/gomemory-hcd151-fusion.test.mjs (65.382917ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 69.85925
      ✖ failing tests:
      test at tests/gomemory-hcd151-fusion.test.mjs:1:1
      ✖ tests/gomemory-hcd151-fusion.test.mjs (65.382917ms)
        'test failed'
- 2026-12-22 19:56 -05:00 · tarea 2,3,5 · verde · caducada · `node --test tests/gomemory-hcd151-fusion.test.mjs` (salida 0)
      ✔ isFusionStep: solo cuando el motor dirige a hcd-fusion (0.325459ms)
      ✔ fusionLabel: el brillo avanza con los cuadros y el ancho no cambia (1.590583ms)
      ✔ ruta HCD: fusión como subetapa activa entre verify y close (7.298333ms)
      ✔ ruta HCD: con color la cápsula de fusión se anima sin perder el fondo (0.447083ms)
      ✔ estado compartido: cambiar solo next avisa a los suscriptores (0.08275ms)
      ✔ temporizador de fusión: solo vive durante la fusión (0.092375ms)
      ✔ regla ACR/ADM: solo durante la fusión y con la pregunta ordenada (0.1135ms)
      ✔ tareas: guarda next y avisa una vez por unidad al entrar en la fusión (0.423916ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 165.885416
- 2026-12-22 19:56 -05:00 · tarea 4 · verde · caducada · `node --test tests/gomemory-hcd151-fusion.test.mjs tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      ✔ ruta HCD: carril, avance, retroceso y ancho (0.866083ms)
      ✔ ajuste visual HCD: cápsulas separadas, nombres del motor y margen adaptable (0.523875ms)
      ✔ margen entre mem y proyecto: una fila vacía solo con altura suficiente (0.090375ms)
      ✔ ruta HCD: recibe cambios del motor con el panel de tareas oculto (0.534625ms)
      ✔ isFusionStep: solo cuando el motor dirige a hcd-fusion (0.370125ms)
      ✔ fusionLabel: el brillo avanza con los cuadros y el ancho no cambia (1.598583ms)
      ✔ ruta HCD: fusión como subetapa activa entre verify y close (7.642ms)
      ✔ ruta HCD: con color la cápsula de fusión se anima sin perder el fondo (0.51125ms)
      ✔ estado compartido: cambiar solo next avisa a los suscriptores (0.1245ms)
      ✔ temporizador de fusión: solo vive durante la fusión (0.099375ms)
      ✔ regla ACR/ADM: solo durante la fusión y con la pregunta ordenada (0.13125ms)
      ✔ tareas: guarda next y avisa una vez por unidad al entrar en la fusión (0.449583ms)
      ℹ tests 13
      ℹ suites 0
      ℹ pass 13
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 169.271875
- 2026-12-22 19:56 -05:00 · tarea 6 · verde · caducada · `node --test tests/gomemory-hcd151-fusion.test.mjs tests/gomemory-context.test.mjs` (salida 0)
      ✔ impacto: omite el aviso de CodeGraph en archivos de documentación (.md, .html, .txt) (0.119833ms)
      ✔ alcance: cada turno conserva la petición y recibe una sola regla sin recargar memoria (0.182083ms)
      ✔ piBlock: alcance mínimo y 30 % menos bytes que v2.3.0 (0.068542ms)
      ✔ piBlock alinea HCD, Modo plan, Splash y socratica_questions con gomemory v2.73.0 (P6) (0.088875ms)
      ✔ isFusionStep: solo cuando el motor dirige a hcd-fusion (0.421916ms)
      ✔ fusionLabel: el brillo avanza con los cuadros y el ancho no cambia (1.763083ms)
      ✔ ruta HCD: fusión como subetapa activa entre verify y close (7.350625ms)
      ✔ ruta HCD: con color la cápsula de fusión se anima sin perder el fondo (0.559291ms)
      ✔ estado compartido: cambiar solo next avisa a los suscriptores (0.076791ms)
      ✔ temporizador de fusión: solo vive durante la fusión (0.088209ms)
      ✔ regla ACR/ADM: solo durante la fusión y con la pregunta ordenada (0.118416ms)
      ✔ tareas: guarda next y avisa una vez por unidad al entrar en la fusión (0.413125ms)
      ℹ tests 23
      ℹ suites 0
      ℹ pass 23
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 164.849958
- 2026-12-22 19:56 -05:00 · tarea 8 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD151FusionLibInstall$' -count=1` (salida 1)
      --- FAIL: TestHCD151FusionLibInstall (0.10s)
          hcd151_fusion_lib_test.go:23: lib/hcd-fusion.ts no se instala o difiere del embebido: stat /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD151FusionLibInstall399523863/001/.pi/agent/extensions/lib/hcd-fusion.ts: no such file or directory
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.466s
      FAIL
- 2026-12-22 20:04 -05:00 · tarea 8 · verde · caducada · `go test ./pkg/installer -run '^TestHCD151FusionLibInstall$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.357s
- 2026-12-22 20:08 -05:00 · tarea 7 · manual · vigente
      Pi real (tmux 200x50, PI_CODING_AGENT_DIR aislado con estas extensiones, Opus 5.5). Unidad de prueba en vía rápida en fusión: el pie muestra '✓ verify → ◎ fusión → ○ close'; capturas sucesivas cambian (glifo ◎↔◉ y subrayado que recorre 'fusión', sin perder el fondo de la cápsula). Con diff de 320 líneas (fusión ejecutada) el agente hizo una sola ventana socratica_questions: título con el resultado de la fusión, opciones No (por defecto) · ADM · ACR · ACR+ADM con sus notas; al elegir No escribió 'Revisión externa: omitida' en ## Fusión y la píldora volvió a '● verify → ○ close'. Con la regla inicial y fusión omitida preguntó contra la skill §4; se corrigió la regla para delegar el cuándo en la skill.
- 2026-12-22 20:09 -05:00 · tarea 1 · verde · vigente · `bash tests/hcd151-engine-fusion.sh` (salida 0)
      stage=close next_action.skill=hcd-fusion
      tras ## Fusión: next_action.skill=hcd-close
- 2026-12-22 20:09 -05:00 · tarea 2,3,5 · verde · vigente · `node --test tests/gomemory-hcd151-fusion.test.mjs` (salida 0)
      ✔ isFusionStep: solo cuando el motor dirige a hcd-fusion (0.5025ms)
      ✔ fusionLabel: el brillo avanza con los cuadros y el ancho no cambia (1.751708ms)
      ✔ ruta HCD: fusión como subetapa activa entre verify y close (8.110583ms)
      ✔ ruta HCD: con color la cápsula de fusión se anima sin perder el fondo (0.54625ms)
      ✔ estado compartido: cambiar solo next avisa a los suscriptores (0.093375ms)
      ✔ temporizador de fusión: solo vive durante la fusión (0.092291ms)
      ✔ regla ACR/ADM: solo durante la fusión, con la forma de Pi y las condiciones de la skill (0.126583ms)
      ✔ tareas: guarda next y avisa una vez por unidad al entrar en la fusión (0.968208ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 172.735625
- 2026-12-22 20:09 -05:00 · tarea 4 · verde · vigente · `node --test tests/gomemory-hcd151-fusion.test.mjs tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      ✔ ruta HCD: carril, avance, retroceso y ancho (0.947875ms)
      ✔ ajuste visual HCD: cápsulas separadas, nombres del motor y margen adaptable (0.708209ms)
      ✔ margen entre mem y proyecto: una fila vacía solo con altura suficiente (0.099167ms)
      ✔ ruta HCD: recibe cambios del motor con el panel de tareas oculto (0.628ms)
      ✔ isFusionStep: solo cuando el motor dirige a hcd-fusion (0.836833ms)
      ✔ fusionLabel: el brillo avanza con los cuadros y el ancho no cambia (1.860791ms)
      ✔ ruta HCD: fusión como subetapa activa entre verify y close (7.895125ms)
      ✔ ruta HCD: con color la cápsula de fusión se anima sin perder el fondo (0.511208ms)
      ✔ estado compartido: cambiar solo next avisa a los suscriptores (0.086833ms)
      ✔ temporizador de fusión: solo vive durante la fusión (0.095958ms)
      ✔ regla ACR/ADM: solo durante la fusión, con la forma de Pi y las condiciones de la skill (0.12325ms)
      ✔ tareas: guarda next y avisa una vez por unidad al entrar en la fusión (0.440208ms)
      ℹ tests 13
      ℹ suites 0
      ℹ pass 13
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 187.736917
- 2026-12-22 20:09 -05:00 · tarea 6 · verde · vigente · `node --test tests/gomemory-hcd151-fusion.test.mjs tests/gomemory-context.test.mjs` (salida 0)
      ✔ impacto: omite el aviso de CodeGraph en archivos de documentación (.md, .html, .txt) (0.080125ms)
      ✔ alcance: cada turno conserva la petición y recibe una sola regla sin recargar memoria (0.160708ms)
      ✔ piBlock: alcance mínimo y 30 % menos bytes que v2.3.0 (0.067625ms)
      ✔ piBlock alinea HCD, Modo plan, Splash y socratica_questions con gomemory v2.73.0 (P6) (0.091375ms)
      ✔ isFusionStep: solo cuando el motor dirige a hcd-fusion (0.377ms)
      ✔ fusionLabel: el brillo avanza con los cuadros y el ancho no cambia (1.676416ms)
      ✔ ruta HCD: fusión como subetapa activa entre verify y close (7.54025ms)
      ✔ ruta HCD: con color la cápsula de fusión se anima sin perder el fondo (0.458541ms)
      ✔ estado compartido: cambiar solo next avisa a los suscriptores (0.07675ms)
      ✔ temporizador de fusión: solo vive durante la fusión (0.092416ms)
      ✔ regla ACR/ADM: solo durante la fusión, con la forma de Pi y las condiciones de la skill (0.113542ms)
      ✔ tareas: guarda next y avisa una vez por unidad al entrar en la fusión (0.412875ms)
      ℹ tests 23
      ℹ suites 0
      ℹ pass 23
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 165.425625
- 2026-12-22 20:09 -05:00 · tarea 8 · verde · vigente · `go test ./pkg/installer -run '^TestHCD151FusionLibInstall$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.459s

## Siguiente
Cerrada con aprobación sobre la revisión ae5cdd1ee9ed.

## Fusión
work_revision: ae5cdd1ee9ed
Huella: constitution_revision c6817f49005c · playbook_revision 7b71397043de
Resultado: omitida: vía rápida sin señales; impacto codegraph con cobertura completa y 0 ciclos, unas 140 líneas de producción añadidas (menos de 300) y ningún archivo cruza 1000 líneas (gomemory-status.ts ya tenía 1934; la lógica nueva va a lib/hcd-fusion.ts)
