package tui

import (
	"strings"
	"testing"
)

const (
	testAdded   = "\x1b[38;2;1;2;3m"
	testRemoved = "\x1b[38;2;4;5;6m"
	testAccent  = "\x1b[38;5;99m"
)

func TestHCD101DiffUsesThemePalette(t *testing.T) {
	t.Parallel()
	req := DiffRequest{
		Path: "a.go", Before: "uno\ndos\n", After: "uno\ntres\n",
		Palette: &Palette{Added: testAdded, Removed: testRemoved, Accent: testAccent},
	}
	out := RenderDiff(req, DiffOptions{Mode: "unified", Width: 80})
	for _, want := range []string{testAdded, testRemoved, testAccent} {
		if !strings.Contains(out, want) {
			t.Errorf("el diff debe usar la secuencia del tema %q:\n%q", want, out)
		}
	}
	if strings.Contains(out, ansiSuccess) {
		t.Errorf("con palette, el diff no debe usar el verde fijo de gomemory:\n%q", out)
	}
}

func TestHCD101PaletteRejectsNonSGR(t *testing.T) {
	t.Parallel()
	evil := "\x1b]0;titulo\x07"
	req := DiffRequest{Path: "a.go", Before: "a\n", After: "b\n", Palette: &Palette{Added: evil, Removed: "\x1b[2J"}}
	out := RenderDiff(req, DiffOptions{Mode: "unified", Width: 80})
	if strings.Contains(out, "\x1b]") || strings.Contains(out, "\x1b[2J") {
		t.Fatalf("palette solo admite secuencias SGR; salida: %q", out)
	}
	if !strings.Contains(out, ansiSuccess) {
		t.Errorf("un rol inválido vuelve al color por defecto:\n%q", out)
	}
}

func TestHCD101ContextUsesThemePalette(t *testing.T) {
	t.Parallel()
	req := ContextRequest{
		Model: "m", Window: 100, Used: 10, Reserve: 5,
		Categories: []ContextCategory{{Name: "Sistema", Tokens: 10}},
		Palette:    &Palette{Accent: testAccent, Border: testRemoved},
	}
	out := RenderContext(req, 60, false)
	if !strings.Contains(out, testAccent) || !strings.Contains(out, testRemoved) {
		t.Errorf("/context debe usar acento y borde del tema:\n%q", out)
	}
	if !strings.Contains(RenderContext(req, 60, true), "Reserva de compactación") {
		t.Errorf("el texto de reserva debe decir «Reserva de compactación»")
	}
}

func TestHCD101EastAsianWidth(t *testing.T) {
	t.Parallel()
	cases := map[string]int{"abc": 3, "日本語": 6, "ñandú": 5, "e\u0301": 1, "━─│": 3, "\x1b[31m語\x1b[0m": 2}
	for s, want := range cases {
		if got := visibleWidth(s); got != want {
			t.Errorf("visibleWidth(%q) = %d; quiero %d", s, got, want)
		}
	}
	if got := truncatePlain("日本語テキスト", 7); visibleWidth(got) > 7 {
		t.Errorf("truncatePlain no debe pasar de 7 columnas: %q (%d)", got, visibleWidth(got))
	}
	req := DiffRequest{Path: "x", Before: "a = 1\n", After: "a = \"日本語のテキスト\"\nb = 2\n"}
	out := RenderDiff(req, DiffOptions{Mode: "split", Width: 100, NoColor: true})
	lines := strings.Split(out, "\n")[1:]
	for _, l := range lines {
		if strings.HasSuffix(l, " ") {
			t.Errorf("la columna derecha no debe dejar espacios al final: %q", l)
		}
		if w := visibleWidth(l); w > 100 {
			t.Errorf("línea de %d columnas excede 100: %q", w, l)
		}
		if i := strings.Index(l, " │ "); i >= 0 && visibleWidth(l[:i]) != (100-3)/2 {
			t.Errorf("el separador debe quedar en la columna %d: %q", (100-3)/2, l)
		}
	}
}

func TestHCD101SequenceArrows(t *testing.T) {
	t.Parallel()
	src := "sequenceDiagram\n  Pi->>Go: render-diff\n  Go-->>Pi: texto\n  Pi-xGo: corta\n  Go--)Pi: asíncrono\n"
	out := RenderMermaid(src, 60, true)
	for _, want := range []string{"Pi ───▶ Go: render-diff", "Go ┄┄┄▶ Pi: texto", "Pi ───× Go: corta", "Go ┄┄┄› Pi: asíncrono"} {
		if !strings.Contains(out, want) {
			t.Errorf("falta %q en:\n%s", want, out)
		}
	}
	if strings.Contains(out, "Go-") {
		t.Errorf("el guion de la flecha no debe pegarse al participante:\n%s", out)
	}
	themed := RenderMermaidWithPalette(src, 60, false, &Palette{Accent: testAccent})
	if !strings.Contains(themed, testAccent) {
		t.Errorf("render-mermaid debe aceptar el acento del tema")
	}
}
