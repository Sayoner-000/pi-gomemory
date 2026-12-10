package tui

import (
	"strings"
	"testing"
)

func TestRenderDiff(t *testing.T) {
	t.Parallel()

	req := DiffRequest{
		Path:   "pkg/app.go",
		Before: "line1\nold2\nline3\n",
		After:  "line1\nnew2a\nnew2b\nline3\n",
	}

	// Modo auto con ancho < 120 usa unified, barras laterales y resumen +2 −1.
	uni := RenderDiff(req, DiffOptions{Mode: "auto", Width: 90, MaxLines: 24, NoColor: true})
	for _, want := range []string{"pkg/app.go", "+2", "−1", "┃", "old2", "new2a", "new2b"} {
		if !strings.Contains(uni, want) {
			t.Errorf("unified falta %q en:\n%s", want, uni)
		}
	}

	// Modo auto con ancho >= 120 usa split (separador │ entre columnas).
	split := RenderDiff(req, DiffOptions{Mode: "auto", Width: 130, MaxLines: 24, NoColor: true})
	if !strings.Contains(split, "│") || !strings.Contains(split, "+2") || !strings.Contains(split, "−1") {
		t.Errorf("split debe mostrar columnas separadas por │ y resumen +2 −1:\n%s", split)
	}
	for _, line := range strings.Split(split, "\n") {
		if w := visibleWidth(line); w > 130 {
			t.Errorf("línea split excede ancho 130 (%d): %q", w, line)
		}
	}

	// Colapsado al superar MaxLines.
	var bigBefore, bigAfter strings.Builder
	for i := 0; i < 40; i++ {
		bigBefore.WriteString("old\n")
		bigAfter.WriteString("new\n")
	}
	collapsed := RenderDiff(DiffRequest{Path: "big.txt", Before: bigBefore.String(), After: bigAfter.String()},
		DiffOptions{Mode: "unified", Width: 80, MaxLines: 6, NoColor: true})
	if !strings.Contains(collapsed, "líneas más") {
		t.Errorf("diff largo debe anunciar líneas omitidas:\n%s", collapsed)
	}
}
