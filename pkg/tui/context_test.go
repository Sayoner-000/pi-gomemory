package tui

import (
	"strings"
	"testing"
)

func TestRenderContext(t *testing.T) {
	t.Parallel()

	req := ContextRequest{
		Model:   "claude-opus-5-5",
		Window:  200_000,
		Used:    120_000,
		Reserve: 16_384,
		Categories: []ContextCategory{
			{Name: "Sistema", Tokens: 12_000},
			{Name: "Herramientas", Tokens: 28_000},
			{Name: "Mensajes", Tokens: 60_000},
			{Name: "Caché leída", Tokens: 20_000},
		},
	}

	out := RenderContext(req, 72, true)
	for _, want := range []string{"Contexto", "claude-opus-5-5", "60%", "120.0k", "200.0k", "━", "─", "Sistema", "Herramientas", "Mensajes", "Caché leída", "Reserva"} {
		if !strings.Contains(out, want) {
			t.Errorf("RenderContext falta %q en:\n%s", want, out)
		}
	}
	for _, line := range strings.Split(out, "\n") {
		if w := visibleWidth(line); w > 72 {
			t.Errorf("línea excede ancho 72 (%d): %q", w, line)
		}
	}

	// Umbral warning (60%) usa color amarillo ANSI; error (>=80%) usa color rojo ANSI.
	coloredMid := RenderContext(req, 72, false)
	if !strings.Contains(coloredMid, "\x1b[38;2;244;198;107m") {
		t.Errorf("60%% debe usar rol warning (#f4c66b)")
	}
	req.Used = 170_000
	coloredHigh := RenderContext(req, 72, false)
	if !strings.Contains(coloredHigh, "\x1b[38;2;255;119;127m") {
		t.Errorf("85%% debe usar rol error (#ff777f)")
	}
}
