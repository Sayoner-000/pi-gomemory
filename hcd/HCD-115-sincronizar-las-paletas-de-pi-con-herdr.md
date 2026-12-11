# Sincronizar las paletas de Pi con Herdr sin cambiar el fondo de la terminal

ID: HCD-115
Tipo: fix
Carril: fast
Motivo: Desajuste demostrado, integración acotada y contrato de fondo acordado

## Intención
Al elegir una de las nueve paletas de Pi, permitir que la interfaz de Herdr use sus colores compatibles, sin sobrescribir personalizaciones ni modificar el fondo por defecto del panel. El emulador sigue siendo la fuente de los colores por defecto de la terminal.

## Reproducción
1. En la sesión diagnosticada con Herdr 0.9.5 y `pi-gomemory-setup` v1.46.1, Pi tenía `theme = dracula` en sus preferencias y Herdr `[theme].name = "terminal"` en su configuración. `herdr pane read <id> --source visible --format ansi` mostró RGB explícito en el panel de Pi: la discrepancia no era una pérdida total de truecolor.
2. En un perfil aislado, con un `config.toml` de Herdr existente en la ruta por defecto, ejecutar `pi-gomemory-setup theme dracula` y luego `pi-gomemory-setup theme gomemory`. Inspeccionar el tema de Pi y la sección `[theme]` de Herdr tras cada comando: v1.46.1 deja Herdr en `dracula` al pasar Pi a `gomemory`, sin generar colores de esa paleta. El mensaje de sincronización para `dracula` informa de la escritura, no de una recarga efectiva del cliente.
3. En un cliente Herdr de prueba, comparar ambas paletas antes y después de **Reload config**. Registrar por separado los colores de la interfaz, los RGB explícitos de Pi y el color por defecto del panel. La comparación con la corrección queda pendiente; los colores finales del emulador no se han verificado.

## Alcance
Incluido: sincronizar automáticamente las nueve paletas al confirmar el selector del instalador o ejecutar `theme <nombre>`, sin bandera ni atajo. Derivar los roles compatibles de `[theme.custom]` de `ResolvePalette`, conservar las personalizaciones y respetar `HERDR_CONFIG_PATH`. Si la configuración existe y admite sincronización, solicitar `herdr server reload-config` a la sesión que resuelva la CLI local, incluso si no hay cambios que escribir. Si Herdr no está instalado o no hay sesión activa, no impedir la selección de Pi; si la recarga falla, informarlo sin afirmar que el cliente aplicó el tema. No crear un archivo ausente. Por SSH no se copia configuración a otros equipos. Verificar en un cliente real `dracula` y `gomemory`: cambia el marco sin teclas manuales, Pi conserva RGB y el panel conserva su fondo por defecto.

También incluido: al confirmar una paleta curada instalada en `/settings` → **Theme** dentro de `pi-gomemory`, sincronizar Herdr sin recargar durante la vista previa. Pi conserva la elección al volver a abrir el lanzador. Quedan fuera el modo automático y los temas de terceros del selector de Pi, así como el asistente de instalación.

Excluido: modificar el perfil o la paleta ANSI del emulador; emitir OSC 11 o aplicar `export.pageBg` al panel; cambiar el generador de temas de Pi; reiniciar automáticamente Herdr o sus paneles; editar la instalación activa durante la validación aislada. HCD-115 amplía HCD-114, que solo mapeaba cinco nombres nativos, y mantiene la decisión de HCD-107 de no forzar el fondo.

## ¿Qué pasa si no lo hacemos?
Pi y Herdr pueden mostrar paletas distintas aun con truecolor disponible. Cuatro paletas de Pi seguirán sin sincronización y el mensaje actual podrá confundirse con una confirmación de que el cliente aplicó el tema.

## Alternativa más barata
Usar el tema nativo de Herdr más parecido y recargar el cliente desde **Reload config**. Conserva el fondo y no requiere código, pero solo cubre cinco paletas por equivalencia y no reproduce sus colores curados.

Referencias de trabajo: Constitución §1.2 (Go y dependencias mínimas), §10 y §21 (pruebas e idempotencia); Playbook HCD-DEF-01, HCD-TDD-01 y HCD-EVIDENCE-01 (definición, reproducción y evidencia vigente).


## Aclaraciones
- [x] Q1. Al confirmar una paleta en el selector del instalador, ¿la sincronización y recarga de Herdr deben ser automáticas, sin bandera ni atajo manual? → pero esto debería ser transparente para el usuario, no debería darse más instrucciones, por debajo del capó, debe configurarse que al aplicar el teme se refresque el herdr según la palesta
- [x] Q2. ¿Qué selector de pi-gomemory debe sincronizar Herdr automáticamente? → Selector dentro de Pi (recomendado)

## Checklist
- [x] 1. La reproducción ya no falla → `go test . -run '^TestHCD115HerdrPaletteSync$' -count=1`
- [x] 2. Comparar la interfaz y el panel de Herdr entre Dracula y Gomemory → observación manual en cliente real aislado: cambian los RGB del marco tras Reload config, el panel retiene ANSI 49 y conserva el RGB explícito. Sin rojo automatizado: es una comprobación del cliente externo.
- [x] 3. Ejecutar la regresión de Go → `go vet ./... && go test -race ./...` (regresión final, sin rojo propio).
- [x] 4. Recargar Herdr automáticamente desde `main.go` al confirmar la paleta → `go test . -run '^TestHCD115HerdrAutomaticReload$' -count=1`.
- [x] 5. Comprobar la recarga sin atajo en un cliente Herdr real → observación manual aislada: el binario ejecuta `theme gomemory` y la interfaz cambia sin enviar teclas ni alterar el fondo del panel. Sin rojo automatizado: cliente externo.

- [x] 6. Conectar la selección nativa de Pi en `extensions/gomemory-herdr-theme.ts` → `node --test tests/gomemory-hcd115-theme.test.mjs`.
- [x] 7. Validar el selector de Pi y el lanzador `pkg/installer/harness.go` → observación manual en Herdr aislado, confirmando la paleta desde `/settings` y comprobando la persistencia al relanzar. Sin rojo automatizado: interacción del cliente externo.

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-11 09:08 -05:00 · tarea 1 · rojo observado · caducada · `go test . -run '^TestHCD115HerdrPaletteSync$' -count=1` (salida 1)
      --- FAIL: TestHCD115HerdrPaletteSync (0.01s)
          main_wizard_test.go:99: gomemory: falta "accent = \"#22e3f7\"" en [theme]
              name = "terminal"
              auto_switch = false
              [theme.custom]
              # Keep my colors
              panel_bg = "reset"
              'blue' = "#123456"
              [theme.custom.light]
              text = "#222222"
              [ui]
      FAIL
      FAIL	pi-gomemory	0.017s
      FAIL
- 2026-12-11 09:13 -05:00 · tarea 1 · verde · caducada · `go test . -run '^TestHCD115HerdrPaletteSync$' -count=1` (salida 0)
      ok  	pi-gomemory	0.098s
- 2026-12-11 09:13 -05:00 · tarea 2 · manual · caducada
      Herdr cliente/servidor 0.9.5 aislados bajo tmux; config check OK en Dracula y Gomemory. Con el mismo cliente, tras Reload config, el fondo de sidebar cambió de RGB 31,32,42 a 6,19,40 y la fila activa de 40,42,54 a 12,31,61. La línea de prueba del panel conservó ANSI 49 (fondo por defecto) y el SGR de primer plano RGB 34,227,247, byte a byte. Pi interactivo con Gomemory en el panel aislado emitió RGB y ANSI 49. No se modificó la configuración de la sesión habitual ni la paleta del emulador; la prueba no mide píxeles del emulador gráfico.
- 2026-12-11 09:17 -05:00 · tarea 3 · verde · caducada · `go vet ./... && go test -race ./...` (salida 0)
      ok  	pi-gomemory	(cached)
      ok  	pi-gomemory/pkg/installer	(cached)
      ok  	pi-gomemory/pkg/tui	(cached)
- 2026-12-11 09:26 -05:00 · tarea 4 · rojo observado · caducada · `go test . -run '^TestHCD115HerdrAutomaticReload$' -count=1` (salida 1)
      --- FAIL: TestHCD115HerdrAutomaticReload (0.02s)
          main_wizard_test.go:108: esperaba recarga transparente, salida: ✓ Tema gomemory instalado y activado en Pi.
              ○ Herdr (/tmp/TestHCD115HerdrAutomaticReload1038384714/001/herdr.toml): no hay tema nativo equivalente; usa --sync-herdr para alinear la interfaz.
      FAIL
      FAIL	pi-gomemory	0.025s
      FAIL
- 2026-12-11 09:27 -05:00 · tarea 4 · verde · caducada · `go test . -run '^TestHCD115HerdrAutomaticReload$' -count=1` (salida 0)
      ok  	pi-gomemory	0.046s
- 2026-12-11 09:28 -05:00 · tarea 2,5 · manual · caducada
      Herdr 0.9.5 aislado bajo tmux. El binario actualizado ejecutó theme gomemory sin bandera: la CLI confirmó recarga y el sidebar pasó de RGB 31,32,42 (Dracula) a 6,19,40 sin tecla de recarga. Después, en la misma sesión, abrí theme sin argumentos y confirmé Claude con Enter: Herdr aplicó RGB 26,23,21 inmediatamente. En ambos casos la línea de prueba del panel retuvo ANSI 49 y el mismo RGB explícito, byte a byte. No se midieron píxeles del emulador gráfico ni se modificó el perfil de terminal habitual.
- 2026-12-11 09:29 -05:00 · tarea 1 · verde · caducada · `go test . -run '^TestHCD115HerdrPaletteSync$' -count=1` (salida 0)
      ok  	pi-gomemory	0.101s
- 2026-12-11 09:29 -05:00 · tarea 3 · verde · caducada · `go vet ./... && go test -race ./...` (salida 0)
      ok  	pi-gomemory	5.042s
      ok  	pi-gomemory/pkg/installer	197.726s
      ok  	pi-gomemory/pkg/tui	(cached)
- 2026-12-11 09:39 -05:00 · tarea 6 · rojo observado · caducada · `node --test tests/gomemory-hcd115-theme.test.mjs` (salida 1)
      not ok 1 - tests/gomemory-hcd115-theme.test.mjs
        ---
        duration_ms: 32.936539
        type: 'test'
        location: '/home/admindocker/data/pi-gomemory/tests/gomemory-hcd115-theme.test.mjs:1:1'
        failureType: 'testCodeFailure'
        exitCode: 1
        signal: ~
        error: 'test failed'
        code: 'ERR_TEST_FAILURE'
        ...
      1..1
      # tests 1
      # suites 0
      # pass 0
      # fail 1
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 39.447348
- 2026-12-11 09:40 -05:00 · tarea 6 · verde · vigente · `node --test tests/gomemory-hcd115-theme.test.mjs` (salida 0)
      TAP version 13
      # Subtest: sincroniza solo elecciones guardadas que esta sesión aplicó
      ok 1 - sincroniza solo elecciones guardadas que esta sesión aplicó
        ---
        duration_ms: 12.216175
        type: 'test'
        ...
      1..1
      # tests 1
      # suites 0
      # pass 1
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 86.665963
- 2026-12-11 09:42 -05:00 · tarea 7 · manual · vigente
      Herdr 0.9.5 y Pi 1.9.1 con HOME, configuración y sesión aislados bajo tmux; launcher generado por el binario de prueba. En /settings → Theme, al mover a Dracula, el sidebar conservó Gomemory (RGB 6,19,40). Al confirmar con Enter, settings.json guardó dracula y sin teclas de recarga el sidebar pasó a RGB 31,32,42. Al salir y relanzar pi-gomemory, Pi mostró su acento Dracula 139,233,253 y Herdr retuvo Dracula. Sin API key ni peticiones al modelo.
- 2026-12-11 09:42 -05:00 · tarea 2,5 · manual · vigente
      Se conserva la observación del cliente aislado de la revisión anterior: el comando theme gomemory cambió el RGB del sidebar de 31,32,42 a 6,19,40 sin teclas; el panel mantuvo ANSI 49 y el RGB explícito byte a byte. Este incremento reutiliza el mismo escritor de roles y la misma función de recarga para ambos selectores; la selección nativa se ejercitó por separado en la tarea 7.
- 2026-12-11 09:43 -05:00 · tarea 1 · verde · vigente · `go test . -run '^TestHCD115HerdrPaletteSync$' -count=1` (salida 0)
      ok  	pi-gomemory	0.098s
- 2026-12-11 09:43 -05:00 · tarea 3 · verde · vigente · `go vet ./... && go test -race ./...` (salida 0)
      ok  	pi-gomemory	5.221s
      ok  	pi-gomemory/pkg/installer	186.857s
      ok  	pi-gomemory/pkg/tui	(cached)
- 2026-12-11 09:46 -05:00 · tarea 4 · verde · vigente · `go test . -run '^TestHCD115HerdrAutomaticReload$' -count=1` (salida 0)
      ok  	pi-gomemory	0.055s

## Siguiente
Cerrada con aprobación sobre la revisión 5dee9e160def.
