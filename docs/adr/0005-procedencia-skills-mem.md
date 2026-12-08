# ADR-0005: Procedencia y selección de las skills de mem

Estado: aceptado en HCD-095, complementa [ADR-0001](0001-repositorio-central-skills.md).
Fecha: 2026-12-05.
Origen: HCD-073 y contrato de gomemory HCD-079, revisión de definición `1b047aefe696`; implementación de pi-gomemory en [HCD-095](../../hcd/HCD-095-validar-procedencia-y-precedencia-de-las.md).

## Contexto

HCD-073 dio prioridad a las skills que `mem` instala en otros agentes. El lector elegía la primera `SKILL.md` legible por nombre. No distinguía una copia de gomemory de una homónima ajena o editada, ni comparaba versiones entre destinos.

Pi necesita conservar esa prioridad para las copias íntegras y proteger las ediciones de su repositorio central. Las instalaciones pueden mezclar versiones de gomemory y pi-gomemory.

## Decisión

El lector acepta una copia de `mem` si `.gomemory-skill.json`, en la carpeta nominal, valida el esquema, el nombre y el SHA256 actual de `SKILL.md`. La marca admite campos desconocidos y ocupa como máximo 4 KiB. Un `SKILL.md` enlazado es válido si coincide su contenido; una carpeta de skill enlazada no lo es.

Gana la copia íntegra con mayor versión numérica comparable `MAJOR.MINOR.PATCH`. Un prefijo `v` se tolera. Con empate o versiones no comparables se conserva el orden de fuentes: Claude, OpenCode, Codex y Gemini. Sin copia íntegra se usa la embebida. `gitlab-release` tiene su fuente en gomemory. Pi consulta el binario `mem` y, si no admite el comando, acepta una copia instalada con procedencia íntegra; no mantiene un respaldo embebido. Esta regla sustituye la excepción original de la skill.

La elección se comparte entre instalación, comprobación de deriva y restauración. El contenido elegido se sanea para Pi; `.pi-gomemory` conserva el hash de esa copia derivada y protege las ediciones locales. El lector nunca repara ni escribe las fuentes de otros agentes.

La versión de las embebidas solo se acredita con un inventario completo, hashes originales y coincidencia con un único tag publicado de gomemory. `skills/provenance.json` registra esa evidencia. La base de v1.35.0 queda sin versión verificable; el `mem` instalado no se usa para asignarle una versión.

## Operación y límites

`doctor` informa de las fuentes y recomienda `mem update` o `mem setup-mcp --scope global` según el desfase que pueda comparar. No emite un aviso de versión si faltan datos comparables. La marca es una huella de integridad, no una firma de autenticidad.

Las instalaciones antiguas sin marca usan las embebidas hasta reinstalar la integración con un escritor compatible. Una interrupción entre la escritura de `SKILL.md` y su marca deja la copia no íntegra; corresponde a `mem` reinstalarla. Pi conserva sus ediciones locales y ofrece `skills-sync --restore` como operación explícita.

## Alternativas descartadas

- Elegir la primera copia por nombre: conserva el defecto de origen y permite que una versión anterior gane a otra más nueva.
- Usar siempre la embebida: elimina el refresco desde `mem` acordado en HCD-073.
- Inferir la versión embebida de `mem version`: el binario instalado puede ser distinto del que produjo los recursos de la release.

## Comprobación

Las pruebas HCD-095 cubren el contrato de integridad, versiones, enlaces, copias editadas, fallback, doctor y restauración. El exportador se prueba con tags y working trees diferentes. La observación con marcas reales de HCD-079 devolvió `skills-sync --check` con código 0 y 21 copias íntegras reconocidas por doctor.
