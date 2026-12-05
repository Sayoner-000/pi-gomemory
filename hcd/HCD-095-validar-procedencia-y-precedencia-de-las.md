# Validar procedencia y precedencia de las skills de mem

ID: HCD-095
Tipo: evolution
Carril: fast
Motivo: unidad gemela de gomemory HCD-079, contrato aprobado 1b047aefe696 con Q1/Q2/Q3 resueltas.

## Intención
Consumir únicamente copias íntegras de mem, elegir la de mayor versión comparable e informar del desfase sin tocar ediciones propias.

## Alcance
Incluido: lector de .gomemory-skill.json según el contrato aprobado de gomemory HCD-079 revisión 1b047aefe696 (entregado en /tmp/hcd079/contrato-aprobado.md); comparación numérica exacta MAJOR.MINOR.PATCH tolerando v; precedencia entre copias íntegras y fallback embebido; avisos doctor con mem update y mem setup-mcp --scope global; registro verificable de versión upstream de cada skill embebida; coherencia instalación/check/restore/doctor; pruebas de contrato y documentación.
Excluido: escritor de marcas de mem (pertenece a gomemory HCD-079), ejecutar actualizaciones de mem, modificar sus destinos, sobrescribir skills propias o editadas de Pi, commits y release.

## ¿Qué pasa si no lo hacemos?
Una homónima ajena, una copia editada o una copia vieja en la primera fuente puede imponerse a skills legítimas y doctor puede declararla al día.

## Alternativa más barata
Usar siempre la embebida elimina el lector pero rompe la prioridad de mem acordada en HCD-073 y el refresco de HCD-080. Solo avisar no evita cargar instrucciones de origen ajeno.

## Contrato y antecedentes
Fuente: contrato aprobado de gomemory HCD-079 (cerrada con aprobación sobre revisión 3230038d8343), revisión de definición 1b047aefe696, cita de aprobación «apruebo 1b047aefe696», transmitido desde gomemory w26:p3. No se reutiliza el número HCD-079 local de pi-gomemory.
HCD-073 priorizó la copia de mem; se mantiene para las copias íntegras. HCD-080 conserva ediciones de Pi y exige comprobación sin escritura. El contrato cerrado sustituye la compatibilidad sin marca del brief preliminar: sin copia íntegra se usa la embebida y se informa.
Marca en carpeta nominal (no en destino resuelto), máximo 4096 bytes, objeto JSON schema numérico entero exacto 1, nombre y sha256 lowercase coincidentes con bytes actuales. Carpeta simbólica no íntegra; SKILL.md simbólico permitido. mem_version ausente/vacía/no cadena no invalida integridad, solo comparación. Campos desconocidos ignorados. Versiones únicamente tres componentes decimales; no sufijos. Gana la íntegra con versión mayor comparable, empate/no comparable conserva orden memSkillSources. Sin íntegra gana embebida. Versión instalada: último campo de mem version, sin aviso si falla/no comparable.
Aclaración de origen recibida desde gomemory w26:p3: la procedencia embebida solo se acredita contra un tag publicado (vX.Y.Z) con sha256 por skill y coincidencia byte a byte con su ruta canónica. Si alguna no coincide o no existe en el tag, toda la base queda sin versión verificable y no se compara su versión. Actualmente data-intensive-design no existe en v2.64.0; no se inventa una versión. Makefile debe copiar de un único tag, nunca mezclar fuentes.
Normas: Constitución del proyecto no aplica; Playbook HCD-FLOW-02 (no inferir contratos), HCD-TASK-01 (atomicidad), HCD-TDD-01 (rojo observado) y HCD-EVIDENCE-01.
Método data-intensive-design: ejes 4 (esquema aditivo y lectores mezclados), 6 (copias con versión y orden determinista) y 9 (mem dueño del origen; copia Pi saneada derivada y regenerable). Escritura de origen y marca puede intercalarse: hash no coincidente no se acepta; no se repara desde el lector.

## Checklist
- [x] 1. Validar integridad y precedencia del lector con casos de contrato C-07 → go test ./pkg/installer -run '^TestHCD095Reader$' -count=1
- [x] 2. Registrar y verificar la procedencia de las skills embebidas en skills/provenance.json → go test . -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs
- [x] 3. Informar en doctor de fuente y desfases de versiones → go test ./pkg/installer -run '^TestHCD095Doctor$' -count=1
- [x] 4. Conservar coherencia de sincronización, comprobación, restauración y avisos → go test ./pkg/installer -run '^TestHCD095Sync$|^TestHCD073|^TestHCD080|^TestHCD075' -count=1 && go test . -run '^TestHCD095SkillsSyncCLI$' -count=1
- [x] 5. Documentar el contrato del lector y los avisos (documentación, sin rojo) → revisión manual de README.md y docs/usage.md y CHANGELOG.md
- [x] 6. Ejecutar regresión final (regresión, sin rojo) → go vet ./... && go test ./... -count=1 && node --test tests/*.test.mjs

- [x] 7. Observar el binario nuevo contra HOME con marcas reales de HCD-079 (integración, sin rojo; solo check y doctor) → go build -o /tmp/pi-gomemory-hcd095 . && /tmp/pi-gomemory-hcd095 skills-sync --check && /tmp/pi-gomemory-hcd095 doctor

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-05 07:53 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD095Reader$' -count=1` (salida 1)
              hcd095_test.go:48: intact=true want false content="---\nname: hcd-verify\n---\noriginal\n"
          --- FAIL: TestHCD095Reader/missing (0.00s)
              hcd095_test.go:48: intact=true want false content="---\nname: hcd-verify\n---\noriginal\n"
          --- FAIL: TestHCD095Reader/null (0.00s)
              hcd095_test.go:48: intact=true want false content="---\nname: hcd-verify\n---\noriginal\n"
          --- FAIL: TestHCD095Reader/array (0.00s)
              hcd095_test.go:48: intact=true want false content="---\nname: hcd-verify\n---\noriginal\n"
          --- FAIL: TestHCD095Reader/trailing (0.00s)
              hcd095_test.go:48: intact=true want false content="---\nname: hcd-verify\n---\noriginal\n"
          --- FAIL: TestHCD095Reader/oversize (0.00s)
              hcd095_test.go:48: intact=true want false content="---\nname: hcd-verify\n---\noriginal\n"
          --- FAIL: TestHCD095Reader/edited (0.00s)
              hcd095_test.go:54: edited accepted
          --- FAIL: TestHCD095Reader/links (0.00s)
              hcd095_test.go:65: directory symlink accepted
          --- FAIL: TestHCD095Reader/precedence (0.00s)
              hcd095_test.go:75: 2.9.9/v2.10.0: got "first" want second
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.298s
      FAIL
- 2026-12-05 07:53 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run '^TestHCD095Reader$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.309s
- 2026-12-05 07:54 -05:00 · tarea 2 · rojo observado · caducada · `go test . -run '^TestHCD095EmbeddedProvenance$' -count=1` (salida 1)
      # pi-gomemory [pi-gomemory.test]
      ./main_hcd095_test.go:39:20: undefined: installer.EmbeddedSkillsVersion
      ./main_hcd095_test.go:41:20: undefined: installer.EmbeddedSkillsVersion
      FAIL	pi-gomemory [build failed]
      FAIL
- 2026-12-05 07:55 -05:00 · tarea 2 · verde · caducada · `go test . -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs` (salida 0)
      ok  	pi-gomemory	0.294s
      ✔ single-tag byte-exact snapshot ignores working tree (109.973667ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (197.147875ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 403.603709
- 2026-12-05 07:56 -05:00 · tarea 3 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD095Doctor$' -count=1` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/hcd095_test.go:44:8: undefined: skillSourcesItem
      pkg/installer/hcd095_test.go:54:10: undefined: installedMemSkillVersion
      pkg/installer/hcd095_test.go:56:10: undefined: installedMemSkillVersion
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-05 07:57 -05:00 · tarea 3 · verde · caducada · `go test ./pkg/installer -run '^TestHCD095Doctor$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.518s
- 2026-12-05 07:58 -05:00 · tarea 4 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD095Sync$|^TestHCD073|^TestHCD080|^TestHCD075' -count=1 && go test . -run '^TestHCD080' -count=1` (salida 1)
      --- FAIL: TestHCD073DoctorDesfase (0.02s)
          hcd073_test.go:91: recién sincronizado se espera OK: {Name:Skills de gomemory al día Status:INFO Details:sin copias íntegras de mem para comparar; la fuente de respaldo es la embebida}
      --- FAIL: TestHCD073SkillsDesdeMem (0.02s)
          hcd073_test.go:115: hcd-verify no viene de mem:
              ---
              name: hcd-verify
              description: embebida
              ---
              embebida
      --- FAIL: TestHCD080EmbeddedSkillDrift (0.00s)
          hcd080_test.go:205: n=0 deriva=[], quiero 2 comparadas y solo hcd-verify desfasada
      --- FAIL: TestHCD080SkillRepoDrift (0.02s)
          hcd080_test.go:239: deriva = [] (<nil>), quiero solo hcd-verify (hcd-close está editada)
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.958s
      FAIL
- 2026-12-05 08:00 -05:00 · tarea 4 · verde · caducada · `go test ./pkg/installer -run '^TestHCD095Sync$|^TestHCD073|^TestHCD080|^TestHCD075' -count=1 && go test . -run '^TestHCD095SkillsSyncCLI$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	1.054s
      ok  	pi-gomemory	0.877s
- 2026-12-05 08:02 -05:00 · tarea 5 · manual · caducada
      Revisados README.md, docs/usage.md y CHANGELOG.md: marca y fallback sin marca, precedencia, versiones desconocidas, ambos comandos de recuperación y procedencia desde un único tag; sin atribuir 2.64.0 a la base actual.
- 2026-12-05 08:04 -05:00 · tarea 6 · falló · caducada · `go vet ./... && go test ./... -count=1 && node --test tests/*.test.mjs` (salida 1)
           [38;2;145;169;197mhideThinkingBlock activo en settings.json[0m
        [38;2;34;227;247m✓[0m Claude Code TUI (pi-cc-extensions) [38;2;145;169;197mactivo (diffs, summaries, /context)[0m
        [38;2;34;227;247m✓[0m Banner gomemory                  [38;2;145;169;197mcabecera gomemory activa[0m
        [38;2;34;227;247m✓[0m Skills gomemory en Pi            [38;2;145;169;197m22 skills cargadas[0m
        [38;2;34;227;247m✓[0m Skills de gomemory al día        [38;2;145;169;197m22 coinciden con la fuente elegida[0m
        [38;2;145;169;197m→[0m Procedencia de skills de gomemory [38;2;145;169;197m0 copias íntegras de mem seleccionadas · base embebida sin versión verificable · sin copia íntegra de mem; fuente elegida embebida (se conservan ediciones de Pi): adversarial-consensus-review, atomic-decomposition, constitution, data-intensive-design, defensive-qa-audit, hcd, hcd-analyze, hcd-approve, hcd-clarify, hcd-close, hcd-define, hcd-implement, hcd-slice, hcd-tasks, hcd-verify, instincts, iterative-retrieval, search-first, socratica, strategic-compact, verify-loop[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean1419806576/001/.local/bin/pi-gomemory[0m
        [38;2;145;169;197m→[0m Paquete fijado pi-cc-extensions  [38;2;145;169;197msin datos de npm; ejecuta pi-gomemory-setup deps-refresh[0m
      FAIL
      FAIL	pi-gomemory/pkg/installer	100.884s
      FAIL
- 2026-12-05 08:08 -05:00 · tarea 6 · verde · caducada · `go vet ./... && go test ./... -count=1 && node --test tests/*.test.mjs` (salida 0)
      ✔ Alt+P alterna el modo plan, bloquea y publica el estado para el header (0.067083ms)
      ✔ tokens: aviso de presupuesto (0.479ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.37175ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.045667ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.033458ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.318959ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.059ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.032583ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.28275ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (879.032583ms)
      ✔ single-tag byte-exact snapshot ignores working tree (204.416875ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (265.60575ms)
      ℹ tests 35
      ℹ suites 0
      ℹ pass 35
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1078.196
- 2026-12-05 08:10 -05:00 · tarea 7 · verde · caducada · `go build -o /tmp/pi-gomemory-hcd095 . && /tmp/pi-gomemory-hcd095 skills-sync --check && /tmp/pi-gomemory-hcd095 doctor` (salida 0)
      8;2;145;169;197m~/.pi-gomemory/skills · 23 de gomemory, 24 del anfitrión, 104 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/Users/josegomezj/.local/bin/pi-gomemory[0m
        [38;2;145;169;197m→[0m Agente claude (vía gomemory)     [38;2;145;169;197mMCP: desconocido (sin comprobar registro ni conexión); skills: .claude/skills: 43 carpeta con SKILL.md; carga efectiva desconocida; CodeGraph: desconocido en este agente (el índice del proyecto no prueba su integración); orientación: mem setup-mcp --scope global --agents claude[0m
        [38;2;145;169;197m→[0m Agente codex (vía gomemory)      [38;2;145;169;197mMCP: desconocido (sin comprobar registro ni conexión); skills: .codex/skills: 24 carpeta con SKILL.md; carga efectiva desconocida; CodeGraph: desconocido en este agente (el índice del proyecto no prueba su integración); orientación: mem setup-mcp --scope global --agents codex[0m
        [38;2;145;169;197m→[0m Agente agy (vía gomemory)        [38;2;145;169;197mMCP: desconocido (sin comprobar registro ni conexión); skills: .gemini/config/skills: 22 carpeta con SKILL.md, .gemini/skills: sin carpeta; carga efectiva desconocida; CodeGraph: desconocido en este agente (el índice del proyecto no prueba su integración); orientación: mem setup-mcp --scope global --agents agy[0m
        [38;2;145;169;197m→[0m Agente opencode (vía gomemory)   [38;2;145;169;197mMCP: desconocido (sin comprobar registro ni conexión); skills: .config/opencode/skills: 21 carpeta con SKILL.md; carga efectiva desconocida; CodeGraph: desconocido en este agente (el índice del proyecto no prueba su integración); orientación: mem setup-mcp --scope global --agents opencode[0m
        [38;2;34;227;247m✓[0m Paquete fijado pi-cc-extensions  [38;2;145;169;197m1.0.24 al día con npm (consulta 2026-12-05 06:50)[0m
- 2026-12-05 08:10 -05:00 · tarea 5 · manual · caducada
      Reobservación final: README.md y docs/usage.md describen marca y fallback, desempates, versiones desconocidas, ambos avisos de doctor y recuperación por tag. CHANGELOG conserva HCD-094 e incorpora HCD-095. La base actual declara sin versión verificable; no promete 2.64.0.
- 2026-12-05 08:11 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run '^TestHCD095Reader$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.228s
- 2026-12-05 08:11 -05:00 · tarea 2 · verde · caducada · `go test . -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs` (salida 0)
      ok  	pi-gomemory	0.167s
      ✔ single-tag byte-exact snapshot ignores working tree (132.183291ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (278.42175ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 510.089417
- 2026-12-05 08:11 -05:00 · tarea 3 · verde · caducada · `go test ./pkg/installer -run '^TestHCD095Doctor$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.302s
- 2026-12-05 08:11 -05:00 · tarea 4 · verde · caducada · `go test ./pkg/installer -run '^TestHCD095Sync$|^TestHCD073|^TestHCD080|^TestHCD075' -count=1 && go test . -run '^TestHCD095SkillsSyncCLI$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.883s
      ok  	pi-gomemory	0.686s
- 2026-12-05 08:11 -05:00 · tarea 5 · manual · vigente
      Documentación reobservada contra el contrato y la implementación: fallback sin marca, versiones comparables/no comparables, preservación de ediciones, avisos y procedencia de tag. HCD-095 tarea 2 ahora nombra skills/provenance.json; no cambió código desde la regresión verde.
- 2026-12-05 08:11 -05:00 · tarea 1 · verde · vigente · `go test ./pkg/installer -run '^TestHCD095Reader$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.221s
- 2026-12-05 08:11 -05:00 · tarea 2 · verde · vigente · `go test . -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs` (salida 0)
      ok  	pi-gomemory	0.169s
      ✔ single-tag byte-exact snapshot ignores working tree (117.011917ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (208.681167ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 421.941917
- 2026-12-05 08:11 -05:00 · tarea 3 · verde · vigente · `go test ./pkg/installer -run '^TestHCD095Doctor$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.325s
- 2026-12-05 08:11 -05:00 · tarea 4 · verde · vigente · `go test ./pkg/installer -run '^TestHCD095Sync$|^TestHCD073|^TestHCD080|^TestHCD075' -count=1 && go test . -run '^TestHCD095SkillsSyncCLI$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.836s
      ok  	pi-gomemory	0.720s
- 2026-12-05 08:11 -05:00 · tarea 6 · verde · vigente · `go vet ./... && go test ./... -count=1 && node --test tests/*.test.mjs` (salida 0)
      ✔ Alt+P alterna el modo plan, bloquea y publica el estado para el header (0.159417ms)
      ✔ tokens: aviso de presupuesto (0.564375ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.531584ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.065666ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.042541ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.360083ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.0635ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.033541ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.302708ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (678.745916ms)
      ✔ single-tag byte-exact snapshot ignores working tree (135.30725ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (199.0725ms)
      ℹ tests 35
      ℹ suites 0
      ℹ pass 35
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 845.554709
- 2026-12-05 08:13 -05:00 · tarea 7 · verde · vigente · `go build -o /tmp/pi-gomemory-hcd095 . && /tmp/pi-gomemory-hcd095 skills-sync --check && /tmp/pi-gomemory-hcd095 doctor` (salida 0)
      8;2;145;169;197m~/.pi-gomemory/skills · 23 de gomemory, 24 del anfitrión, 104 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/Users/josegomezj/.local/bin/pi-gomemory[0m
        [38;2;145;169;197m→[0m Agente claude (vía gomemory)     [38;2;145;169;197mMCP: desconocido (sin comprobar registro ni conexión); skills: .claude/skills: 43 carpeta con SKILL.md; carga efectiva desconocida; CodeGraph: desconocido en este agente (el índice del proyecto no prueba su integración); orientación: mem setup-mcp --scope global --agents claude[0m
        [38;2;145;169;197m→[0m Agente codex (vía gomemory)      [38;2;145;169;197mMCP: desconocido (sin comprobar registro ni conexión); skills: .codex/skills: 24 carpeta con SKILL.md; carga efectiva desconocida; CodeGraph: desconocido en este agente (el índice del proyecto no prueba su integración); orientación: mem setup-mcp --scope global --agents codex[0m
        [38;2;145;169;197m→[0m Agente agy (vía gomemory)        [38;2;145;169;197mMCP: desconocido (sin comprobar registro ni conexión); skills: .gemini/config/skills: 22 carpeta con SKILL.md, .gemini/skills: sin carpeta; carga efectiva desconocida; CodeGraph: desconocido en este agente (el índice del proyecto no prueba su integración); orientación: mem setup-mcp --scope global --agents agy[0m
        [38;2;145;169;197m→[0m Agente opencode (vía gomemory)   [38;2;145;169;197mMCP: desconocido (sin comprobar registro ni conexión); skills: .config/opencode/skills: 21 carpeta con SKILL.md; carga efectiva desconocida; CodeGraph: desconocido en este agente (el índice del proyecto no prueba su integración); orientación: mem setup-mcp --scope global --agents opencode[0m
        [38;2;34;227;247m✓[0m Paquete fijado pi-cc-extensions  [38;2;145;169;197m1.0.24 al día con npm (consulta 2026-12-05 06:50)[0m

## Siguiente
Cerrada con aprobación sobre la revisión fe97ff385e66.
