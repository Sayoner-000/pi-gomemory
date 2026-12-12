package tui

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"math"
	"strings"
)

// ContextCategory representa una categoría de uso de tokens dentro del contexto.
type ContextCategory struct {
	Name   string `json:"name"`
	Tokens int    `json:"tokens"`
}

// ContextRequest es el payload JSON que recibe `pi-gomemory-setup render-context`.
type ContextRequest struct {
	Model      string            `json:"model,omitempty"`
	Window     int               `json:"window"`
	Used       int               `json:"used"`
	Reserve    int               `json:"reserve,omitempty"`
	Categories []ContextCategory `json:"categories"`
	// Palette lleva los colores del tema activo de Pi (opcional, HCD-101).
	Palette *Palette `json:"palette,omitempty"`
}

// RenderContext produce el desglose visual de /context en español, respetando
// el ancho indicado y los umbrales 50 % (warning) / 80 % (error).
func RenderContext(req ContextRequest, width int, noColor bool) string {
	if width < 28 {
		width = 28
	}
	// Modelo y categorías llegan del payload: sin caracteres de control (HCD-123).
	req.Model = sanitizeLine(req.Model)
	innerW := width - 4
	window := req.Window
	if window <= 0 {
		window = 200_000
	}
	used := req.Used
	if used < 0 {
		used = 0
	}
	ratio := math.Min(1, float64(used)/float64(window))
	pct := int(math.Round(ratio * 100))
	st := resolveStyles(req.Palette)

	pctColor := st.accentB
	if ratio >= 0.8 {
		pctColor = st.errorB
	} else if ratio >= 0.5 {
		pctColor = st.warningB
	}

	barCells := innerW - 22
	if barCells > 28 {
		barCells = 28
	}
	if barCells < 8 {
		barCells = 8
	}

	var lines []string
	title := "◆ Contexto"
	if strings.TrimSpace(req.Model) != "" {
		title += " · " + strings.TrimSpace(req.Model)
	}
	lines = append(lines, paint("╭─ ", st.border, noColor)+paint(truncatePlain(title, innerW-2), st.accentB, noColor)+
		paint(" "+strings.Repeat("─", maxInt(1, innerW-visibleWidth(truncatePlain(title, innerW-2))-1))+"╮", st.border, noColor))

	row := func(content string) {
		clipped := truncateANSI(content, innerW)
		lines = append(lines, paint("│ ", st.border, noColor)+padRight(clipped, innerW)+paint(" │", st.border, noColor))
	}
	divider := func() {
		lines = append(lines, paint("├"+strings.Repeat("─", width-2)+"┤", st.border, noColor))
	}

	summary := fmt.Sprintf("%s  %s %s",
		renderBar(ratio, barCells, st, noColor),
		paint(fmt.Sprintf("%d%%", pct), pctColor, noColor),
		paint(fmt.Sprintf("(%s/%s)", formatCompact(used), formatCompact(window)), st.muted, noColor),
	)
	row(summary)
	divider()

	for _, cat := range req.Categories {
		if cat.Tokens < 0 {
			cat.Tokens = 0
		}
		catPct := 0.0
		if window > 0 {
			catPct = (float64(cat.Tokens) * 100.0) / float64(window)
		}
		right := fmt.Sprintf("%7s  %5.1f%%", formatCompact(cat.Tokens), catPct)
		nameMax := maxInt(6, innerW-len(right)-2)
		left := paint(truncatePlain(sanitizeLine(cat.Name), nameMax), st.text, noColor)
		gap := maxInt(1, innerW-visibleWidth(left)-len(right))
		row(left + strings.Repeat(" ", gap) + paint(right, st.muted, noColor))
	}

	if req.Reserve > 0 {
		divider()
		freeBeforeCompact := maxInt(0, window-req.Reserve-used)
		resLine := fmt.Sprintf("Reserva de compactación: %s · margen libre: %s",
			formatCompact(req.Reserve), formatCompact(freeBeforeCompact))
		row(paint(resLine, st.muted, noColor))
	}

	divider()
	row(paint("Esc", st.text, noColor) + paint(" o ", st.muted, noColor) + paint("q", st.text, noColor) + paint(" para cerrar", st.muted, noColor))
	lines = append(lines, paint("╰"+strings.Repeat("─", width-2)+"╯", st.border, noColor))
	return strings.Join(lines, "\n")
}

// RunRenderContext ejecuta el subcomando CLI `pi-gomemory-setup render-context`.
func RunRenderContext(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("render-context", flag.ContinueOnError)
	fs.SetOutput(stderr)
	width := fs.Int("width", 76, "ancho máximo en columnas")
	noColor := fs.Bool("no-color", false, "desactivar colores ANSI")
	if err := fs.Parse(args); err != nil {
		return 2
	}
	raw, err := io.ReadAll(io.LimitReader(stdin, 2<<20))
	if err != nil {
		fmt.Fprintf(stderr, "render-context: leer stdin: %v\n", err)
		return 1
	}
	var req ContextRequest
	if err := json.Unmarshal(raw, &req); err != nil {
		fmt.Fprintf(stderr, "render-context: JSON inválido: %v\n", err)
		return 2
	}
	fmt.Fprintln(stdout, RenderContext(req, *width, *noColor))
	return 0
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}
