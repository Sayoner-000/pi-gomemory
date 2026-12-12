package tui

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"
	"unicode"
)

// Payload hostil: OSC 52 (portapapeles), borrado de pantalla, CSI en C1 y un
// retorno de carro suelto que reescribiría la línea.
const hcd123Evil = "x\x1b]52;c;SYNTH-PAYLOAD\x07y\x1b[2Jz\u009b31m\rw"

// assertNoInjectedControls exige que, quitadas las secuencias SGR que genera la
// paleta, la salida no tenga ningún carácter de control salvo el salto de línea.
func assertNoInjectedControls(t *testing.T, label, out string) {
	t.Helper()
	for _, r := range stripANSI(out) {
		if r != '\n' && unicode.IsControl(r) {
			t.Fatalf("%s: carácter de control %U en la salida:\n%q", label, r, out)
		}
	}
	if strings.Contains(out, "\x1b]") || strings.Contains(out, "\x1b[2J") {
		t.Fatalf("%s: secuencia del payload en la salida:\n%q", label, out)
	}
	if !strings.Contains(out, "␛") {
		t.Fatalf("%s: el ESC del payload debe verse como ␛ (Control Pictures):\n%q", label, out)
	}
}

func TestHCD123RenderersNeutralizeControls(t *testing.T) {
	t.Parallel()

	diffReq := DiffRequest{Path: "a" + hcd123Evil + ".go", Before: "uno\r\ndos\n", After: "uno\r\n" + hcd123Evil + "\n"}
	for _, mode := range []string{"unified", "split"} {
		out := RenderDiff(diffReq, DiffOptions{Mode: mode, Width: 160})
		assertNoInjectedControls(t, "diff "+mode, out)
		// \r\n sigue siendo un fin de línea: «uno» es contexto, no un cambio ni «uno␍».
		if strings.Contains(out, "uno␍") || strings.Contains(out, "+ uno") {
			t.Fatalf("diff %s: \\r\\n debe normalizarse como fin de línea:\n%q", mode, out)
		}
	}

	ctx := RenderContext(ContextRequest{
		Model: "modelo" + hcd123Evil, Window: 1000, Used: 100,
		Categories: []ContextCategory{{Name: "cat" + hcd123Evil + "\nfalsa", Tokens: 10}},
	}, 120, false)
	assertNoInjectedControls(t, "context", ctx)

	for name, src := range map[string]string{
		"flowchart":    "flowchart LR\nA[ini" + hcd123Evil + "] --> B",
		"sequence":     "sequenceDiagram\nA->>B: hola" + hcd123Evil,
		"no soportado": "pie\n" + hcd123Evil,
	} {
		assertNoInjectedControls(t, "mermaid "+name, RenderMermaid(src, 120, false))
	}

	// Ruta CLI completa: JSON por stdin → stdout.
	raw, _ := json.Marshal(diffReq)
	var stdout, stderr bytes.Buffer
	if code := RunRenderDiff([]string{"--width", "100"}, bytes.NewReader(raw), &stdout, &stderr); code != 0 {
		t.Fatalf("render-diff: código %d: %s", code, stderr.String())
	}
	assertNoInjectedControls(t, "render-diff CLI", stdout.String())
}
