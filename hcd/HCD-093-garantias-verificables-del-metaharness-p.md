# Garantías verificables del metaharness Pi-only

ID: HCD-093
Tipo: evolution
Carril: full
Motivo: Decisiones interdependientes sobre presupuesto de contexto, diagnóstico y guardia del grafo, ciclo de /plan, revisiones de skills y portabilidad de configuración

## Intención
Convertir las reglas prioritarias en comportamientos comprobables sin ampliar la gestión a otros agentes. Tomar el diagnóstico y el protocolo CodeGraph ya presentes como trabajo previo sin commit y respetar la corrección de activación de /plan ya commiteada. Aclarar el alcance, los contratos y la evidencia antes de implementar.


## Alcance
Incluido: documentar y validar el diagnóstico y protocolo de CodeGraph ya presentes en el árbol de trabajo; definir el comportamiento restante del grafo y de `/plan`, los presupuestos de contexto, la verificación de skills externas, los smokes opt-in, y el alcance de portabilidad y avisos de `doctor`. La implementación de cada incremento queda sujeta a la definición aprobada.
Excluido: reimplementar la activación de `/plan` ya corregida en `cf178bb`; indexar dentro de `/plan`; instalar o modificar configuraciones de otros agentes desde pi-gomemory; reintroducir `pi-antigravity`; exportar credenciales o ejecutar smokes autenticados sin autorización; publicar una versión.

## ¿Qué pasa si no lo hacemos?
El estado del índice se puede diagnosticar con el trabajo previo, pero la consulta del grafo sigue dependiendo de que se siga el protocolo. No hay un contrato nuevo para el presupuesto ni para los cambios de sesión. Fijar y verificar revisiones de skills, validar Codex y Playwright en condiciones reales y trasladar configuración gestionada seguirían siendo tareas separadas o manuales.

## Alternativa más barata
Conservar solo el diagnóstico y el protocolo de CodeGraph, junto con la corrección ya commiteada de `/plan`. Da una señal verificable sobre el índice sin bloquear el flujo ni ampliar el alcance; no da garantías adicionales sobre presupuestos, ciclo de sesión, revisiones externas o importación.

## Historias
### US1. Evidencia de impacto y estado de `/plan`
Como persona que trabaja en Pi, quiero distinguir qué impacto se ha comprobado y cuándo el modo de planificación aplica su guardia, para decidir con evidencia antes de modificar el repositorio.
- C-01: Dado un proyecto con índice ausente, desfasado, vigente o no verificable, cuando consulte `doctor`, entonces la salida distingue el estado sin presentarlo como prueba de cobertura de rutas.
- C-02: Dado que `/plan` está activo, cuando Pi entra en otra sesión mediante `new`, `resume` o `fork`, entonces el indicador, el prompt y la guardia quedan apagados; al ejecutar `reload` en la misma sesión conservan el estado anterior (Q3).
- C-09: Dada una solicitud de edición sin evidencia suficiente de impacto, cuando Pi vaya a editar, entonces avisa antes de la edición e identifica qué no pudo verificar y no añade un bloqueo por falta de evidencia; siguen aplicando las restricciones ya vigentes de `/plan` (Q1).

### US2. Presupuesto de contexto
Como persona que mantiene una sesión larga, quiero distinguir el límite de la inyección de memoria del uso de la ventana del modelo, para interpretar los avisos y el recorte correctamente.
- C-03: Dada una salida UTF-8 de `mem context` próxima a 24 576 bytes, cuando se componga la sección, entonces solo ese texto respeta el límite y conserva caracteres completos; el aviso, los separadores y el bloque Pi se contabilizan aparte (Q2).
- C-04: Dada una medición fiable de uso de contexto, cuando se consulte `/tokens`, entonces se muestra un aviso solo si la proporción medida, antes de redondear, supera el 60 %, sin usar cuota de proveedor ni reportar una estimación como certeza.
- C-10: Dada una sesión con `mem context` disponible, cuando se inicie Pi sin pedir un paquete, entonces se conserva la carga actual sin empaquetado por tarea; al solicitar un paquete explícitamente se respeta el presupuesto de tokens indicado (Q4).

### US3. Verificación de dependencias y servicios
Como persona que instala y mantiene Pi, quiero poder comprobar las revisiones de las skills externas y validar los servicios de forma explícita, para no confundir fixtures o actualizaciones automáticas con compatibilidad demostrada.
- C-05: Dada una revisión de `impeccable`, `frontend-design` o `playwright-cli` distinta de la fijada en el catálogo, cuando se instale o actualice, entonces se conserva o instala únicamente la revisión fijada y se avisa de la discrepancia; una revisión nueva requiere un cambio del catálogo (Q5).
- C-06: Dado un entorno opt-in autorizado, cuando se ejecute el smoke de `codex-usage` con una cuenta real o el de `playwright-cli` con un ejecutable estable fijado, entonces quedan registrados el resultado y las versiones pertinentes, sin credenciales en la evidencia. Los fixtures o un smoke omitido no sustituyen esa evidencia.

### US4. Portabilidad y diagnóstico Pi-only
Como persona que traslada una instalación de Pi, quiero reconocer qué configuración gestiona el harness y distinguir sus diagnósticos de la orientación para otros agentes, para evitar cambios o avisos engañosos.
- C-07: Dado un perfil en un HOME temporal, cuando se exporte e importe, entonces solo viajan preferencias y referencias de enlaces gestionados resolubles dentro del HOME de destino, sin copiar los archivos enlazados, exportar secretos, reproducir enlaces ajenos o externos ni sobrescribir colisiones en silencio (Q6).
- C-08: Dado `agy` disponible o el plugin retirado aún configurado en Pi, cuando se consulte `doctor`, entonces la salida distingue ambas señales y no modifica otros agentes.
- C-11: Dado cualquiera de los cuatro agentes que ya detecta `doctor`, cuando se informe de MCP, skills o CodeGraph, entonces se distingue lo que se pudo comprobar de lo desconocido y se orienta con el comando `mem setup-mcp` aplicable, sin instalar ni modificar configuración externa.

## Antecedentes y reglas aplicables
HCD-073 adoptó CodeGraph como grafo principal; HCD-089 y HCD-090 delimitan el bloqueo de herramientas en `/plan`. HCD-084 eligió actualizar las skills externas automáticamente y excluyó estas skills del catálogo versionado. HCD-085 retiró el plugin Antigravity y la integración anterior de Playwright a través de `/tdd`. Estos cambios requieren decisiones explícitas si se altera esa política. `mem constitution` declara que la plantilla no aplica a pi-gomemory. Se aplica el Playbook HCD, §2 (intención, verificación y alcance) y §3 (HCD-FLOW-01/02/03: carril, aclaración y aprobación citada).

## Aclaraciones
- [x] Q1. ¿Qué debe hacer Pi antes de editar cuando no hay evidencia de impacto de CodeGraph para el proyecto y los archivos implicados: A) avisar y permitir la edición, dejando constancia de lo no verificado; B) bloquear la edición hasta reunir la evidencia y definir por separado las excepciones para índice ausente, modo lite o CLI incompatible? → A
- [x] Q2. ¿Qué debe cubrir el límite de 24 576 bytes UTF-8 de [1.2]: A) solo la salida de mem context, como hoy; B) esa salida más el aviso de recorte, dejando fuera el bloque fijo de Pi; C) toda la sección gomemory, incluidos aviso, separadores y bloque fijo de Pi? → A
- [x] Q3. ¿Qué política debe seguir /plan al cambiar de sesión: A) reiniciar a apagado en toda transición (new, resume, fork y reload); B) reiniciar a apagado al entrar en otra sesión (new, resume o fork), pero conservar el estado al recargar la misma (reload); C) conservar el estado global actual y exigir /plan off para desactivarlo? → B
- [x] Q4. Para [1.1], ¿cómo debe entrar el presupuesto de tokens en Pi: A) mantener mem context como carga de sesión y ofrecer el paquete por tarea solo bajo demanda; B) construir el paquete por tarea automáticamente, conservando por separado las instrucciones obligatorias; C) aplazar la integración de paquetes y conservar solo el límite UTF-8 actual? → A
- [x] Q5. Para [4.1], si skills.sh anuncia una revisión distinta de la validada, ¿debe pi-gomemory A) conservar o instalar solo la revisión validada y avisar, con cada subida aprobada mediante un cambio del catálogo; B) conservar la revisión validada como predeterminada, pero permitir que la persona pruebe otra revisión explícitamente en un entorno aislado sin enlazarla a Pi? → A
- [x] Q6. Para [7.1], ¿qué debe transportar el perfil: A) solo preferencias y referencias de enlaces gestionados que se puedan resolver dentro del HOME de destino, sin incluir sus archivos ni enlaces ajenos; B) además, incluir los archivos gestionados necesarios para reproducir esos enlaces en el HOME de destino? Ambas opciones excluyen secretos, enlaces externos y sobrescrituras silenciosas. → A

## Slices
### VS-01. Impacto visible y ciclo de `/plan` coherente
Tareas: 1, 2, 3, 4, 5, 6
Criterios: C-01, C-02, C-09

Primera entrega acordada en el examen. `doctor` distingue los cuatro estados del índice y el aviso previo declara qué faltó sin bloquear por esa carencia. Las pruebas distinguen vigencia del índice de cobertura, comprueban el aviso antes de editar y observan indicador, prompt y guardia juntos en `new`, `resume`, `fork` y `reload`. La verificación debe respetar la exclusión de indexar dentro de `/plan`. El diagnóstico y protocolo previos son punto de partida, no evidencia registrada por el motor.

### VS-02. Presupuestos de contexto visibles y medibles
Tareas: 7, 8, 9
Criterios: C-03, C-04, C-10

Comprobar el corte UTF-8 sobre la salida de `mem context`, la generación explícita de paquetes bajo presupuesto y el aviso de `/tokens`. La evidencia distingue bytes inyectados, tokens del paquete y uso de la ventana del modelo; cubre exactamente el 60 %, un valor mayor y falta de medición fiable.

### VS-03. Instalación y actualización de skills con revisión fijada
Tareas: 10, 11
Criterios: C-05

Instalación y actualización incorporan únicamente las revisiones validadas y avisan ante discrepancias. La prueba verifica el contenido o identidad fijados y la conservación frente a una revisión distinta en las rutas que hoy instalan o actualizan, incluido el arranque de Pi.

### VS-04. Smokes reales opt-in con evidencia separada
Tareas: 12, 13
Criterios: C-06

Dos comprobaciones diferenciadas: `codex-usage` con una sesión OAuth vigente de una cuenta autorizada y `playwright-cli` con su ejecutable estable fijado. Registrar versiones y distinguir éxito, fallo y omisión sin exponer credenciales. Los fixtures no sustituyen la evidencia real y una omisión no se registra como aprobación del criterio.

### VS-05. Perfil portable de preferencias y enlaces gestionados
Tareas: 14, 15, 16
Criterios: C-07

Validar exportación e importación entre HOME temporales: preferencias y referencias resolubles dentro del destino, sin copia del archivo enlazado, fuga de secretos, enlaces ajenos o externos ni colisiones silenciosas. Incluir un caso negativo donde la ruta aparente pertenece a HOME pero su destino resuelto sale de él.

### VS-06. Diagnóstico Pi-only y orientación a otros agentes
Tareas: 17, 18, 19
Criterios: C-08, C-11

`doctor` distingue `agy` como binario detectado de `pi-antigravity` como paquete configurado en Pi, sin confundir nombres similares. Para los cuatro agentes detectados distingue evidencia disponible de estado desconocido por componente y muestra la orientación aplicable, sin escribir en sus configuraciones.

## Checklist

Las tareas 1 y 2 registran una línea base ya implementada fuera de la unidad; no se fabricará un rojo retrospectivo. Los nombres de pruebas nuevas indican comprobaciones a crear en implementación. Las observaciones reales de 12 y 13 requieren un entorno autorizado; sin esa evidencia permanecen pendientes. Ejecutar la tarea 19 al final.

- [x] 1. Verificar la clasificación de CodeGraph ya incorporada a `doctor`, incluidos índice ausente, desfasado, vigente, no verificable y omisión en lite → `go test ./pkg/installer -run '^TestDoctorCodeGraphIndex$' -count=1`.
- [x] 2. Contrastar la clasificación de `pkg/installer/doctor.go` con CodeGraph 1.6.7 real en un repositorio temporal → evidencia manual: registrar versión y concordancia de la salida del binario recién construido con `codegraph status --strict --json` antes de inicializar, con el índice vigente y después de añadir un archivo; comprobar que un ejecutable sin soporte de `--strict` no produce un OK.
- [x] 3. Emitir en `extensions/gomemory-context.ts` el aviso de impacto antes de `edit` o `write` si la exploración observada no respalda el proyecto, la sesión y la ruta que se modifica, sin añadir un bloqueo → `node --test --test-name-pattern='impacto: aviso antes de editar' tests/gomemory-context.test.mjs` (sin evidencia, solo estado del índice, otra ruta o sesión, y evidencia aplicable; contrastar el orden con la llamada y las restricciones de `/plan`).
- [x] 4. Suprimir nuevos arranques de `mem code-refresh` durante `/plan` desde `extensions/gomemory-context.ts` → `node --test --test-name-pattern='impacto: no inicia refresco en plan' tests/gomemory-context.test.mjs` (guardar memoria y finalizar el turno con el modo activo o apagado; no implica cancelar procesos ya iniciados).
- [x] 5. Apagar en `extensions/gomemory-plan.ts` el indicador, el prompt y la guardia al entrar en otra sesión con `new`, `resume` o `fork` → `node --test --test-name-pattern='ciclo plan: cambio de sesión' tests/gomemory-plan.test.mjs`.
- [x] 6. Preservar en `extensions/gomemory-plan.ts` el indicador, el prompt y la guardia tras `reload` de la misma sesión → `node --test --test-name-pattern='ciclo plan: reload de la misma sesión' tests/gomemory-plan.test.mjs` (reinstanciar la extensión y comprobar ambos estados, activo y apagado).
- [x] 7. Caracterizar en `extensions/gomemory-context.ts` el límite de 24 576 bytes de la salida de `mem context`, con truncado UTF-8 y aviso y bloque Pi fuera del tope → `node --test --test-name-pattern='contexto: límite UTF-8 del contenido' tests/gomemory-context.test.mjs`.
- [x] 8. Exponer en `extensions/gomemory-context.ts` el paquete por tarea bajo demanda mediante la CLI existente `mem pack build --task T --max-tokens N`, sin construirlo al iniciar Pi → `node --test --test-name-pattern='contexto: paquete bajo demanda' tests/gomemory-context.test.mjs` (comprobar arranque normal y contrato del contador del paquete devuelto).
- [x] 9. Mostrar en `extensions/gomemory-status.ts` el aviso de uso de contexto al consultar `/tokens` sin alterar su alternancia del pie → `node --test --test-name-pattern='tokens: aviso de presupuesto' tests/gomemory-status.test.mjs` (sin medición fiable, exactamente 60 % y valor inmediatamente superior antes de redondear).
- [x] 10. Fijar las revisiones verificadas de las tres skills externas mediante identificadores inmutables en el catálogo → `go test ./pkg/installer -run '^TestExternalSkillsPinnedCatalog$' -count=1`.
- [x] 11. Impedir que una actualización o instalación de skills enlace contenido que no coincide con la revisión fijada → `go test ./pkg/installer -run '^TestExternalSkillsRejectUnverifiedRevision$' -count=1` (instalación, actualización y `skills-update --if-due`, conservando la revisión validada y avisando ante discrepancia o verificación fallida).
- [x] 12. Validar `codex-usage` (`pkg/installer/codex_usage.go`) con el smoke opt-in de una cuenta con OAuth de Pi vigente y autorización expresa → evidencia manual: `pi-gomemory-setup codex-usage --json` sobre el binario bajo prueba devuelve un resumen de cuota válido; guardar solo versiones, estado y resultado de aserciones, no el JSON ni credenciales. Un fallo u omisión no satisface la tarea.
- [x] 13. Validar la skill externa `playwright-cli` (`pkg/installer/externalskills.go`) con el ejecutable estable fijado en un entorno opt-in → evidencia manual: registrar revisión de la skill y versión del ejecutable, abrir una página local en HOME temporal y comprobar su título con la CLI. Un fallo u omisión no satisface la tarea.
- [x] 14. Exportar un perfil limitado a preferencias gestionadas mediante lista permitida y referencias de enlaces cuya gestión pueda acreditarse → `go test ./pkg/installer -run '^TestProfileExportAllowlist$' -count=1` (el artefacto no contiene archivos enlazados, secretos ni datos de configuración ajenos).
- [x] 15. Importar el perfil portable sin cambiar ni copiar los archivos de destino → `go test ./pkg/installer -run '^TestProfileRoundTrip$' -count=1` (dos HOME temporales y referencias internas resolubles).
- [x] 16. Rechazar importaciones con destino fuera del HOME resuelto, destino ausente o colisión no autorizada → `go test ./pkg/installer -run '^TestProfileImportRejectsUnsafeTargets$' -count=1` (incluye directorio intermedio enlazado fuera de HOME; los datos existentes se conservan).
- [x] 17. Distinguir `agy` en PATH del paquete npm exacto `pi-antigravity` en el diagnóstico de Pi → `go test ./pkg/installer -run '^TestDoctorRetiredAntigravityExactPackage$' -count=1` (incluye entrada versionada, nombre parecido y `agy` sin paquete).
- [x] 18. Informar por agente detectado la evidencia disponible o desconocida de MCP, skills y CodeGraph sin escribir configuración ajena → `go test ./pkg/installer -run '^TestDoctorOtherAgentReadOnlyDiagnostics$' -count=1` (cuatro agentes, orientación `mem setup-mcp` y comparación de los archivos antes y después).
- [x] 19. Ejecutar la regresión completa de la unidad → `go vet ./... && go test -race ./... && node --test tests/*.test.mjs`.

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-03 07:15 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run '^TestDoctorCodeGraphIndex$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.873s
- 2026-12-03 07:16 -05:00 · tarea 2 · manual · caducada
      CodeGraph 1.6.7 y binario recién construido: antes de init initialized=false y doctor WARN no inicializado; tras init pendingChanges=0 y doctor OK; tras añadir archivo el índice se actualizó automáticamente a 2 archivos, pendingChanges=0 y doctor OK, en concordancia. Con ejecutable simulado que rechaza --strict (exit 2), doctor WARN no verificable, no OK.
- 2026-12-03 07:19 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern='impacto: aviso antes de editar' tests/gomemory-context.test.mjs` (salida 1)
      ✖ impacto: aviso antes de editar (0.404333ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 118.535875
      ✖ failing tests:
      test at tests/gomemory-context.test.mjs:23:1
      ✖ impacto: aviso antes de editar (0.404333ms)
        TypeError [Error]: hooks.get(...) is not a function
            at edit (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-context.test.mjs:26:68)
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-context.test.mjs:28:21)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3)
- 2026-12-03 07:19 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern='impacto: aviso antes de editar' tests/gomemory-context.test.mjs` (salida 0)
      ✔ impacto: aviso antes de editar (0.581125ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 128.002875
- 2026-12-03 07:19 -05:00 · tarea 4 · rojo observado · caducada · `node --test --test-name-pattern='impacto: no inicia refresco en plan' tests/gomemory-context.test.mjs` (salida 1)
      ℹ duration_ms 119.789458
      ✖ failing tests:
      test at tests/gomemory-context.test.mjs:59:1
      ✖ impacto: no inicia refresco en plan (0.752875ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        1 !== 0
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-context.test.mjs:67:10)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 1,
          expected: 0,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-03 07:19 -05:00 · tarea 4 · verde · caducada · `node --test --test-name-pattern='impacto: no inicia refresco en plan' tests/gomemory-context.test.mjs` (salida 0)
      ✔ impacto: no inicia refresco en plan (0.697333ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 121.140667
- 2026-12-03 07:19 -05:00 · tarea 5 · rojo observado · caducada · `node --test --test-name-pattern='ciclo plan: cambio de sesión' tests/gomemory-plan.test.mjs` (salida 1)
      ✖ ciclo plan: cambio de sesión (0.559167ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 123.953791
      ✖ failing tests:
      test at tests/gomemory-plan.test.mjs:41:1
      ✖ ciclo plan: cambio de sesión (0.559167ms)
        TypeError [Error]: s.hooks.get(...) is not a function
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-plan.test.mjs:46:37)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3)
- 2026-12-03 07:20 -05:00 · tarea 5 · verde · caducada · `node --test --test-name-pattern='ciclo plan: cambio de sesión' tests/gomemory-plan.test.mjs` (salida 0)
      ✔ ciclo plan: cambio de sesión (0.6205ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 119.179958
- 2026-12-03 07:20 -05:00 · tarea 6 · rojo observado · caducada · `node --test --test-name-pattern='ciclo plan: reload de la misma sesión' tests/gomemory-plan.test.mjs` (salida 1)
      ℹ duration_ms 118.321083
      ✖ failing tests:
      test at tests/gomemory-plan.test.mjs:41:1
      ✖ ciclo plan: reload de la misma sesión (0.845625ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        false !== true
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-plan.test.mjs:47:10)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-03 07:20 -05:00 · tarea 6 · verde · caducada · `node --test --test-name-pattern='ciclo plan: reload de la misma sesión' tests/gomemory-plan.test.mjs` (salida 0)
      ✔ ciclo plan: reload de la misma sesión (0.589959ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 118.04775
- 2026-12-03 07:23 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern='impacto: aviso antes de editar' tests/gomemory-context.test.mjs` (salida 0)
      ✔ impacto: aviso antes de editar (1.146208ms)
      ✔ impacto: aviso antes de editar write y guardia plan (0.343333ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 123.04025
- 2026-12-03 07:23 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern='impacto: aviso antes de editar' tests/gomemory-context.test.mjs` (salida 1)
      ℹ duration_ms 122.007
      ✖ failing tests:
      test at tests/gomemory-context.test.mjs:46:1
      ✖ impacto: aviso antes de editar reconoce exploración CLI (0.397208ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        1 !== 0
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-context.test.mjs:51:9)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 1,
          expected: 0,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-03 07:23 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern='impacto: aviso antes de editar' tests/gomemory-context.test.mjs` (salida 0)
      ✔ impacto: aviso antes de editar (0.746125ms)
      ✔ impacto: aviso antes de editar reconoce exploración CLI (0.106167ms)
      ✔ impacto: aviso antes de editar write y guardia plan (0.322ms)
      ℹ tests 3
      ℹ suites 0
      ℹ pass 3
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 124.487167
- 2026-12-03 07:31 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern='impacto: aviso antes de editar' tests/gomemory-context.test.mjs` (salida 1)
          at ModuleLoader.importForEntryPoint (node:internal/modules/esm/loader:372:21)
          at Module.executeUserEntryPoint [as runMain] (node:internal/modules/run_main:184:34)
          at node:internal/main/run_main_module:33:47
      Node.js v26.14.0
      ✖ tests/gomemory-context.test.mjs (119.678875ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 122.744458
      ✖ failing tests:
      test at tests/gomemory-context.test.mjs:1:1
      ✖ tests/gomemory-context.test.mjs (119.678875ms)
        'test failed'
- 2026-12-03 07:31 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern='impacto: aviso antes de editar' tests/gomemory-context.test.mjs` (salida 1)
      ℹ duration_ms 126.112416
      ✖ failing tests:
      test at tests/gomemory-context.test.mjs:49:1
      ✖ impacto: aviso antes de editar reconoce alias del proyecto (0.859333ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        1 !== 0
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-context.test.mjs:61:10)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 1,
          expected: 0,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-03 07:32 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern='impacto: aviso antes de editar' tests/gomemory-context.test.mjs` (salida 0)
      ✔ impacto: aviso antes de editar (0.863875ms)
      ✔ impacto: aviso antes de editar reconoce alias del proyecto (0.750708ms)
      ✔ impacto: aviso antes de editar reconoce exploración CLI (0.144583ms)
      ✔ impacto: aviso antes de editar write y guardia plan (0.33925ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 122.467
- 2026-12-03 18:09 -05:00 · tarea 7 · rojo NO observado (el comando pasó) · caducada · `node --test --test-name-pattern='contexto: límite UTF-8 del contenido' tests/gomemory-context.test.mjs` (salida 0)
      ✔ contexto: límite UTF-8 del contenido (0.720541ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 130.791834
- 2026-12-03 18:26 -05:00 · tarea 7 · verde · caducada · `node --test --test-name-pattern='contexto: límite UTF-8 del contenido' tests/gomemory-context.test.mjs` (salida 0)
      ✔ contexto: límite UTF-8 del contenido (1.008625ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 142.064125
- 2026-12-03 19:00 -05:00 · tarea 8 · rojo observado · caducada · `node --test --test-name-pattern='contexto: paquete bajo demanda' tests/gomemory-context.test.mjs` (salida 1)
      ℹ duration_ms 135.688333
      ✖ failing tests:
      test at tests/gomemory-context.test.mjs:31:1
      ✖ contexto: paquete bajo demanda (4.210875ms)
        AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
          assert.ok(s.commands.has("pack"))
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-context.test.mjs:40:9)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-03 19:00 -05:00 · tarea 8 · verde · caducada · `node --test --test-name-pattern='contexto: paquete bajo demanda' tests/gomemory-context.test.mjs` (salida 0)
      ✔ contexto: paquete bajo demanda (1.23ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 137.643792
- 2026-12-03 19:04 -05:00 · tarea 9 · rojo observado · caducada · `node --test --test-name-pattern='tokens: aviso de presupuesto' tests/gomemory-status.test.mjs` (salida 1)
      ℹ duration_ms 120.88675
      ✖ failing tests:
      test at tests/gomemory-status.test.mjs:13:1
      ✖ tokens: aviso de presupuesto (0.858ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        0 !== 1
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:27:9)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 0,
          expected: 1,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-03 19:05 -05:00 · tarea 9 · verde · caducada · `node --test --test-name-pattern='tokens: aviso de presupuesto' tests/gomemory-status.test.mjs` (salida 0)
      ✔ tokens: aviso de presupuesto (0.494791ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 124.407333
- 2026-12-03 19:07 -05:00 · tarea 10 · rojo observado · caducada · `go test ./pkg/installer -run '^TestExternalSkillsPinnedCatalog$' -count=1` (salida 1)
      --- FAIL: TestExternalSkillsPinnedCatalog (0.00s)
          external_pins_test.go:14: impeccable: fuente no fijada: [-y skills add pbakaus/impeccable -g -a pi -s impeccable -y]
          external_pins_test.go:15: manual sin pin: npx skills add pbakaus/impeccable -g -a pi -s impeccable -y
          external_pins_test.go:14: frontend-design: fuente no fijada: [-y skills add anthropics/skills -g -a pi -s frontend-design -y]
          external_pins_test.go:15: manual sin pin: npx skills add anthropics/skills -g -a pi -s frontend-design -y
          external_pins_test.go:14: playwright-cli: fuente no fijada: [-y skills add microsoft/playwright-cli -g -a pi -s playwright-cli -y]
          external_pins_test.go:15: manual sin pin: npx skills add microsoft/playwright-cli -g -a pi -s playwright-cli -y
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.474s
      FAIL
- 2026-12-03 19:08 -05:00 · tarea 10 · verde · caducada · `go test ./pkg/installer -run '^TestExternalSkillsPinnedCatalog$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.199s
- 2026-12-03 19:13 -05:00 · tarea 11 · rojo observado · caducada · `go test ./pkg/installer -run '^TestExternalSkillsRejectUnverifiedRevision$' -count=1` (salida 1)
      --- FAIL: TestExternalSkillsRejectUnverifiedRevision (0.90s)
          --- FAIL: TestExternalSkillsRejectUnverifiedRevision/install (0.33s)
              external_pins_test.go:21: no rechazó contenido no verificado: {Installed:[impeccable frontend-design playwright-cli] Updated:[] Changed:[impeccable frontend-design playwright-cli] Failed:[] Skipped:}
          --- FAIL: TestExternalSkillsRejectUnverifiedRevision/update (0.29s)
              external_pins_test.go:21: no rechazó contenido no verificado: {Installed:[] Updated:[impeccable frontend-design playwright-cli] Changed:[] Failed:[] Skipped:}
          --- FAIL: TestExternalSkillsRejectUnverifiedRevision/if-due (0.28s)
              external_pins_test.go:23: impeccable enlazada sin verificar
      FAIL
      FAIL	pi-gomemory/pkg/installer	1.532s
      FAIL
- 2026-12-03 19:15 -05:00 · tarea 11 · verde · caducada · `go test ./pkg/installer -run '^TestExternalSkillsRejectUnverifiedRevision$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	1.090s
- 2026-12-03 19:26 -05:00 · tarea 11 · verde · caducada · `go test ./pkg/installer -run 'TestExternalSkillsRejectUnverifiedRevision|TestSkillTreeIDMatchesGit|TestHCD084|TestHCD045PiBlock' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	2.998s
- 2026-12-03 19:27 -05:00 · tarea 17 · rojo observado · caducada · `go test ./pkg/installer -run '^TestDoctorRetiredAntigravityExactPackage$' -count=1` (salida 1)
      --- FAIL: TestDoctorRetiredAntigravityExactPackage (0.01s)
          --- FAIL: TestDoctorRetiredAntigravityExactPackage/parecido (0.00s)
              doctor_antigravity_test.go:29: plugin=true want false; agy=true
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.341s
      FAIL
- 2026-12-03 19:27 -05:00 · tarea 17 · falló · caducada · `go test ./pkg/installer -run '^TestDoctorRetiredAntigravityExactPackage$' -count=1` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/doctor.go:12:2: "strings" imported and not used
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-03 19:28 -05:00 · tarea 17 · verde · caducada · `go test ./pkg/installer -run '^TestDoctorRetiredAntigravityExactPackage$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.248s
- 2026-12-03 19:37 -05:00 · tarea 14 · rojo observado · caducada · `go test ./pkg/installer -run '^TestProfileExportAllowlist$' -count=1` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/profile_test.go:26:11: undefined: RunProfile
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-03 19:38 -05:00 · tarea 14 · verde · caducada · `go test ./pkg/installer -run '^TestProfileExportAllowlist$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.711s
- 2026-12-03 19:39 -05:00 · tarea 15 · rojo observado · caducada · `go test ./pkg/installer -run '^TestProfileRoundTrip$' -count=1` (salida 1)
      --- FAIL: TestProfileRoundTrip (0.20s)
          profile_import_test.go:24: import: Uso: pi-gomemory-setup profile export
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.531s
      FAIL
- 2026-12-03 19:40 -05:00 · tarea 15 · falló · caducada · `go test ./pkg/installer -run '^TestProfileRoundTrip$' -count=1` (salida 1)
      --- FAIL: TestProfileRoundTrip (0.21s)
          profile_import_test.go:43: /private/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestProfileRoundTrip3987258739/003/.claude/skills/mine <nil>
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.539s
      FAIL
- 2026-12-03 19:41 -05:00 · tarea 15 · verde · caducada · `go test ./pkg/installer -run '^TestProfileRoundTrip$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.440s
- 2026-12-03 19:42 -05:00 · tarea 16 · verde · caducada · `go test ./pkg/installer -run '^TestProfileImportRejectsUnsafeTargets$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.282s
- 2026-12-03 19:42 -05:00 · tarea 18 · rojo observado · caducada · `go test ./pkg/installer -run '^TestDoctorOtherAgentReadOnlyDiagnostics$' -count=1` (salida 1)
      --- FAIL: TestDoctorOtherAgentReadOnlyDiagnostics (0.01s)
          doctor_agents_test.go:29: Agente claude (vía gomemory) sin "MCP: desconocido": mem setup-mcp --scope global --agents claude
          doctor_agents_test.go:29: Agente claude (vía gomemory) sin "CodeGraph: desconocido": mem setup-mcp --scope global --agents claude
          doctor_agents_test.go:29: Agente claude (vía gomemory) sin "skills:": mem setup-mcp --scope global --agents claude
          doctor_agents_test.go:31: {Agente claude (vía gomemory) INFO mem setup-mcp --scope global --agents claude}
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.245s
      FAIL
- 2026-12-03 19:43 -05:00 · tarea 18 · verde · vigente · `go test ./pkg/installer -run '^TestDoctorOtherAgentReadOnlyDiagnostics$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.248s
- 2026-12-03 19:52 -05:00 · tarea 12 · manual · vigente
      Autorización expresa A en esta conversación. Binario recién compilado del árbol tree+0894cf06755b, versión dev; Pi 1.7.0. Ejecutado codex-usage --json con OAuth vigente real de Pi. Aserciones PASS: planType no vacío, ventanas presentes, porcentajes finitos en 0..100, nombres presentes y fechas de reinicio válidas. Salida capturada solo en memoria del proceso validador; no se mostró ni guardó JSON de cuota ni credenciales.
- 2026-12-03 19:54 -05:00 · tarea 13 · manual · vigente
      Autorización expresa A en esta conversación. Skill playwright-cli fijada al commit oficial dc5f4d5616ab5a28ded12fd7101a4d49bd59a820 (rev-parse comprobado). CLI estable fijada @playwright/cli@0.1.25, --version devuelve 0.1.25; instalada por npx solo bajo HOME/XDG temporal. Con navegador Chrome nuevo sin perfil personal, abrió página HTTP en 127.0.0.1 con puerto efímero y eval document.title coincidió exactamente con HCD-093 local smoke. Aserciones PASS: página local, título y HOME temporal; sesión cerrada y servidor local detenido. Sin instalación global ni acceso a cuenta o configuración del navegador personal.
- 2026-12-03 19:54 -05:00 · tarea 19 · verde · vigente · `go vet ./... && go test -race ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ modo plan permite lecturas de codegraph y bloquea mutaciones HCD o de índice (0.301334ms)
      ✔ planShortcutKeys: Alt+P y Ctrl+Alt+P; en Windows y WSL solo Ctrl+Alt+P (0.115375ms)
      ✔ Alt+P alterna el modo plan, bloquea y publica el estado para el header (0.305167ms)
      ✔ tokens: aviso de presupuesto (1.190834ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.682583ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.081208ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.061ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.581958ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.111292ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.071083ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.5255ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1266.055417ms)
      ℹ tests 33
      ℹ suites 0
      ℹ pass 33
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1540.990958
- 2026-12-03 19:58 -05:00 · tarea 2 · manual · vigente
      Reobservación final con binario dev recién compilado tree+0894cf06755b y CodeGraph real1.6.7 en proyecto temporal aislado. Antes de init: initialized=false, strict exit1 y doctor WARN no inicializado. Tras init --yes --local-only: initialized=true, fileCount1, strict exit0 y doctor OK al día. Tras añadir added.go: pendingChanges.added=1, fileCount1, strict exit1 y doctor WARN desfasado o incompleto; esta vez se observó desfase real (no autoindexado). Ejecutable sustituto sin soporte --strict devuelve64 y doctor WARN no verificable, nunca OK. Sin cambios en fuentes del proyecto.
- 2026-12-03 19:58 -05:00 · tarea 1 · verde · vigente · `go test ./pkg/installer -run '^TestDoctorCodeGraphIndex$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	1.089s
- 2026-12-03 19:58 -05:00 · tarea 3 · verde · vigente · `node --test --test-name-pattern='impacto: aviso antes de editar' tests/gomemory-context.test.mjs` (salida 0)
      ✔ impacto: aviso antes de editar (1.79775ms)
      ✔ impacto: aviso antes de editar reconoce alias del proyecto (1.191625ms)
      ✔ impacto: aviso antes de editar reconoce exploración CLI (0.239833ms)
      ✔ impacto: aviso antes de editar write y guardia plan (0.641417ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 240.942084
- 2026-12-03 19:58 -05:00 · tarea 4 · verde · vigente · `node --test --test-name-pattern='impacto: no inicia refresco en plan' tests/gomemory-context.test.mjs` (salida 0)
      ✔ impacto: no inicia refresco en plan (1.370416ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 231.652583
- 2026-12-03 19:58 -05:00 · tarea 5 · verde · vigente · `node --test --test-name-pattern='ciclo plan: cambio de sesión' tests/gomemory-plan.test.mjs` (salida 0)
      ✔ ciclo plan: cambio de sesión (1.304208ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 230.521041
- 2026-12-03 19:58 -05:00 · tarea 6 · verde · vigente · `node --test --test-name-pattern='ciclo plan: reload de la misma sesión' tests/gomemory-plan.test.mjs` (salida 0)
      ✔ ciclo plan: reload de la misma sesión (1.220459ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 233.000333
- 2026-12-03 19:58 -05:00 · tarea 7 · verde · vigente · `node --test --test-name-pattern='contexto: límite UTF-8 del contenido' tests/gomemory-context.test.mjs` (salida 0)
      ✔ contexto: límite UTF-8 del contenido (0.956041ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 239.062167
- 2026-12-03 19:58 -05:00 · tarea 8 · verde · vigente · `node --test --test-name-pattern='contexto: paquete bajo demanda' tests/gomemory-context.test.mjs` (salida 0)
      ✔ contexto: paquete bajo demanda (1.7775ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 241.103167
- 2026-12-03 19:58 -05:00 · tarea 9 · verde · vigente · `node --test --test-name-pattern='tokens: aviso de presupuesto' tests/gomemory-status.test.mjs` (salida 0)
      ✔ tokens: aviso de presupuesto (1.159667ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 238.830167
- 2026-12-03 19:58 -05:00 · tarea 10 · verde · vigente · `go test ./pkg/installer -run '^TestExternalSkillsPinnedCatalog$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.212s
- 2026-12-03 19:58 -05:00 · tarea 11 · verde · vigente · `go test ./pkg/installer -run 'TestExternalSkillsRejectUnverifiedRevision|TestSkillTreeIDMatchesGit|TestHCD084|TestHCD045PiBlock' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	3.049s
- 2026-12-03 19:58 -05:00 · tarea 14 · verde · vigente · `go test ./pkg/installer -run '^TestProfileExportAllowlist$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.580s
- 2026-12-03 19:58 -05:00 · tarea 15 · verde · vigente · `go test ./pkg/installer -run '^TestProfileRoundTrip$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.403s
- 2026-12-03 19:58 -05:00 · tarea 16 · verde · vigente · `go test ./pkg/installer -run '^TestProfileImportRejectsUnsafeTargets$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.248s
- 2026-12-03 19:58 -05:00 · tarea 17 · verde · vigente · `go test ./pkg/installer -run '^TestDoctorRetiredAntigravityExactPackage$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.207s
- 2026-12-03 20:11 -05:00 · tarea  · rectificación de intento rojo 01a23e2b-9aa6-747c-b815-90d677d537b2 · vigente
      {"reason":"El agente ejecutó --expect-fail por error en la tarea 7 de caracterización: el límite UTF-8 ya estaba implementado y la comprobación pasó antes de cambios de producción. Se retira solo la obligación derivada de ese intento inaplicable; se conserva íntegra la evidencia original y su verde vigente, sin afirmar un rojo observado.","quote":"autorizo la rectificación en gomemory»","client":"pi"}

## Siguiente
Cerrada con aprobación sobre la revisión 3a3bc851e63c.
