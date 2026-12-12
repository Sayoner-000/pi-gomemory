# Los renderers TUI neutralizan las secuencias de control del payload (H-04)

ID: HCD-123
Tipo: fix
Carril: fast
Motivo: fix de seguridad acotado (H-04, ACR C-001) con reproducción clara y punto de corrección definido

## Intención
Que render-diff, render-context y render-mermaid nunca emitan al terminal caracteres de control llegados en el payload (OSC 52, borrado de pantalla, CSI C1, retorno de carro), conservando solo las secuencias SGR que genera la paleta

## Reproducción
Origen: hallazgo H-04 (ACR C-001) del informe de auditoría ACR + ADM del 2026-12-12 sobre 4e15f07. El informe llega a main con el PR #30.

La extensión `extensions/gomemory-diff.ts` pasa a `pi-gomemory-setup render-diff` la ruta y el contenido de los archivos que edita el modelo, y los otros dos renderers reciben datos parecidos. En `pkg/tui`, `pick` y `sgrRe` validan solo la paleta. `truncatePlain` copia cada rune tal cual y `truncateANSI` deja pasar todo lo que no sea SGR. Así, cualquier carácter de control del payload acaba en stdout y Pi lo pinta en el terminal.

1. Llama a `RenderDiff` con `path` o `after` que contengan `ESC ] 52;c;SYNTH-PAYLOAD BEL` (OSC 52, escribe en el portapapeles) y `ESC [2J` (borra la pantalla).
2. La salida contiene esas secuencias tal cual.
3. Pasa lo mismo con `model` y los nombres de categoría en `RenderContext`, y con el código fuente en `RenderMermaid`, también por el recuadro de reserva que se usa con dialectos no soportados.

Test de regresión: `go test -run TestHCD123RenderersNeutralizeControls ./pkg/tui/`

## Alcance
Incluido: saneador de caracteres de control para la entrada de los tres renderers.
- Nuevo saneador en `pkg/tui/style.go` que se aplica a la entrada no confiable de `RenderDiff` (`Path`, `Before`, `After`), `RenderContext` (`Model` y `Categories[].Name`) y `RenderMermaidWithPalette` (el código fuente).
- Cada carácter de control (`unicode.IsControl`: C0, DEL y C1) se sustituye por su símbolo del bloque Control Pictures (␛, ␇, ␍, ␡…), y los C1 por �, como eligió la persona.
- En el contenido multilínea se conservan `\t` y `\n`, y `\r\n` se normaliza a `\n`. En los campos de una sola línea (ruta, modelo, categoría), `\n` también se sustituye.
- La salida conserva únicamente las secuencias SGR que genera la paleta.
- Test de regresión en `pkg/tui/hcd123_test.go`.

Excluido: lo que no es un carácter de control ni entrada de `pkg/tui`.
- Los caracteres de formato bidireccional (Cf, por ejemplo U+202E). Es otra clase de ataque, conocida como Trojan Source.
- El código TypeScript de las extensiones.
- La validación de la paleta, que ya hizo HCD-101.
- H-01 a H-03 y H-05 a H-07.

## ¿Qué pasa si no lo hacemos?
Un archivo editado por el modelo, o un nombre de modelo o de categoría, puede llevar secuencias que sobrescriben el portapapeles (OSC 52), borran o falsean la pantalla, mueven el cursor o cambian el título del terminal en cuanto Pi muestra el diff, /context o el diagrama. Se trata de inyección de secuencias de terminal a partir de contenido no confiable.

## Alternativa más barata
Sustituir por espacios, como propone el informe. Cuesta lo mismo, pero la persona eligió Control Pictures porque así el diff deja ver que el archivo contiene caracteres de control en lugar de ocultarlo. Sanear solo en `RunRender*` dejaría sin proteger las funciones públicas `Render*`, así que se sanea dentro de ellas.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla en `pkg/tui/style.go`, `pkg/tui/diff.go`, `pkg/tui/context.go` y `pkg/tui/mermaid.go`, con el test de `pkg/tui/hcd123_test.go` → re-ejecutar la reproducción

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 12:27 -05:00 · tarea 1 · rojo observado · caducada · `go test -count=1 -run TestHCD123RenderersNeutralizeControls ./pkg/tui/` (salida 1)
      --- FAIL: TestHCD123RenderersNeutralizeControls (0.00s)
          hcd123_test.go:38: diff unified: carácter de control U+001B en la salida:
              "\x1b[38;2;34;227;247m◆\x1b[0m \x1b[1m\x1b[38;2;229;244;255max\x1b]52;c;SYNTH-PAYLOAD\ay\x1b[2Jz\u009b31m\rw.go\x1b[0m \x1b[38;2;106;224;156m+1\x1b[0m \x1b[38;2;255;119;127m−1\x1b[0m\n\x1b[38;2;99;120;151m│\x1b[0m \x1b[38;2;99;120;151m   1\x1b[0m \x1b[38;2;145;169;197m  uno\x1b[0m\n\x1b[38;2;255;119;127m┃\x1b[0m \x1b[38;2;99;120;151m   2\x1b[0m \x1b[38;2;255;119;127m− dos\x1b[0m\n\x1b[38;2;106;224;156m┃\x1b[0m \x1b[38;2;99;120;151m   2\x1b[0m \x1b[38;2;106;224;156m+ x\x1b]52;c;SYNTH-PAYLOAD\ay\x1b[2Jz\u009b31m\rw\x1b[0m"
      FAIL
      FAIL	pi-gomemory/pkg/tui	0.228s
      FAIL
- 2026-12-12 12:27 -05:00 · tarea 1 · verde · vigente · `go test -count=1 -run TestHCD123RenderersNeutralizeControls ./pkg/tui/` (salida 0)
      ok  	pi-gomemory/pkg/tui	0.151s

## Siguiente
Cerrada con aprobación sobre la revisión ed3dc3c2aaec.
