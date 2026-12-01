# Lanzador aplica compresión de contexto max por defecto

ID: HCD-091
Tipo: evolution
Carril: fast
Motivo: Cambio acotado al lanzador, opt-out por variable ya decidido por la persona

## Intención
Al arrancar pi-gomemory en un proyecto con .memory/ y sin context_compression_level explícito, el lanzador ejecuta mem settings --compression-level=max; PI_GOMEMORY_COMPRESSION_DEFAULT=0 lo desactiva; codemode sigue híbrido por defecto (HCD-071)


## Alcance
Incluido: paso nuevo en `GenerateHarnessScript` (`pkg/installer/harness.go`). Resuelve la raíz del proyecto igual que `mem` (`git rev-parse --show-toplevel`, o `pwd`) y, si existe `<raíz>/.memory/` y su archivo de ajustes no trae la clave `context_compression_level`, ejecuta `mem settings --compression-level=max` en silencio. `PI_GOMEMORY_COMPRESSION_DEFAULT` lo desactiva con la regla de HCD-037 (vacía, 0 o false lo dejan activo). Prueba, README, ayuda del CLI y CHANGELOG.
Excluido: subcomando o estado en `~/.pi-gomemory` (la persona eligió solo la variable). Proyectos sin `.memory/` (no se crea nada en directorios no inicializados). Un nivel elegido a mano, incluido `structural` explícito. El paso de codemode, que ya es híbrido por defecto (HCD-071) y no cambia.

## ¿Qué pasa si no lo hacemos?
Cada proyecto sigue en `structural` hasta que la persona ejecuta `mem settings --compression-level=max` a mano en cada uno. Hoy solo este repo está en max.

## Alternativa más barata
Ejecutarlo a mano por proyecto. Se descartó porque la persona pidió que pi-gomemory lo active por defecto. `InstallAll` no puede hacerlo porque no escribe en el directorio actual y `mem settings` es por proyecto (`<raíz git>/.memory/settings.json`, comprobado con un HOME temporal).


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. El lanzador aplica max solo con `.memory/` y sin clave explícita, respeta un nivel elegido, no crea `.memory/` y obedece `PI_GOMEMORY_COMPRESSION_DEFAULT` → `go test -count=1 ./pkg/installer -run ^TestHCD091Launcher`
- [x] 2. Documentar el valor por defecto y la variable en README, ayuda del CLI y CHANGELOG → `go test -count=1 ./pkg/installer -run ^TestHCD091Docs`
- [x] 3. Regresión completa (sin rojo: es la suite entera) → `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-01 12:10 -05:00 · tarea 1 · falló · caducada · `go test -count=1 ./pkg/installer -run ^TestHCD091(AppliesMaxByDefault|RespectsExplicitLevel|SkipsUninitialized|OptOut)$` (salida 2)
      sh: 1: Syntax error: "(" unexpected
- 2026-12-01 12:11 -05:00 · tarea 1 · verde · caducada · `go test -count=1 ./pkg/installer -run ^TestHCD091Launcher` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.139s
- 2026-12-01 12:11 -05:00 · tarea 2 · verde · caducada · `go test -count=1 ./pkg/installer -run ^TestHCD091Docs` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.004s
- 2026-12-01 12:11 -05:00 · tarea 3 · falló · caducada · `sh -c go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs` (salida 2)
      	buildjson       build -json encoding
      	buildmode       build modes
      	c               calling between Go and C
      	cache           build and test caching
      	environment     environment variables
      	filetype        file types
      	goauth          GOAUTH environment variable
      	go.mod          the go.mod file
      	gopath          GOPATH environment variable
      	goproxy         module proxy protocol
      	importpath      import path syntax
      	modules         modules, module versions, and more
      	module-auth     module authentication using go.sum
      	packages        package lists and patterns
      	private         configuration for downloading non-public code
      	testflag        testing flags
      	testfunc        testing functions
      	vcs             controlling version control with GOVCS
      Use "go help <topic>" for more information about that topic.
- 2026-12-01 12:11 -05:00 · tarea 3 · verde · caducada · `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs` (salida 0)
      ok 17 - renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim)
        ---
        duration_ms: 0.875589
        type: 'test'
        ...
      # Subtest: HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida
      ok 18 - HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida
        ---
        duration_ms: 219.439968
        type: 'test'
        ...
      1..18
      # tests 18
      # suites 0
      # pass 18
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 347.201043
- 2026-12-01 12:13 -05:00 · tarea 1 · verde · caducada · `go test -count=1 ./pkg/installer -run ^TestHCD091Launcher` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.082s
- 2026-12-01 12:14 -05:00 · tarea 1 · verde · vigente · `go test -count=1 ./pkg/installer -run ^TestHCD091Launcher` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.095s
- 2026-12-01 12:14 -05:00 · tarea 2 · verde · vigente · `go test -count=1 ./pkg/installer -run ^TestHCD091Docs` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.006s
- 2026-12-01 12:14 -05:00 · tarea 3 · verde · vigente · `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs` (salida 0)
      ok 17 - renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim)
        ---
        duration_ms: 0.611138
        type: 'test'
        ...
      # Subtest: HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida
      ok 18 - HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida
        ---
        duration_ms: 228.816445
        type: 'test'
        ...
      1..18
      # tests 18
      # suites 0
      # pass 18
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 377.42386

## Siguiente
Cerrada con aprobación sobre la revisión aab6efb56919.
