package tui

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"regexp"
	"strings"
)

var (
	flowEdgeRe = regexp.MustCompile(`^\s*([^\s\-\[\(\{>]+)(?:\s*[\[\(\{]([^\]\)\}]+)[\]\)\}])?\s*(?:-->|==>|-.->|---)(?:\|([^|]+)\|)?\s*([^\s\-\[\(\{>]+)(?:\s*[\[\(\{]([^\]\)\}]+)[\]\)\}])?`)
	// Un participante admite guiones internos (`api-gw`), pero no al final: así
	// `Go-->>Pi` se lee como `Go` + `-->>` + `Pi` (HCD-101).
	seqEdgeRe = regexp.MustCompile(`^\s*([A-Za-z0-9_.]+(?:-[A-Za-z0-9_.]+)*)\s*(-->>|->>|--x|-x|--\)|-\)|-->|->)\s*([A-Za-z0-9_.]+(?:-[A-Za-z0-9_.]+)*)\s*:\s*(.+)$`)
	stateRe   = regexp.MustCompile(`^\s*(\[\*\]|[A-Za-z0-9_.-]+)\s*-->\s*(\[\*\]|[A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$`)
	classRe   = regexp.MustCompile(`^\s*([A-Za-z0-9_.-]+)\s*(?:<\|--|--\|>|-->|<--|\*--|o--|\.\.>|--)\s*([A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$`)
	erRe      = regexp.MustCompile(`^\s*([A-Za-z0-9_.-]+)\s+[|o}{]+--[|o}{]+\s+([A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$`)
)

// RenderMermaid renderiza un diagrama Mermaid (5 dialectos principales) en
// cajas y flechas ASCII/Unicode dentro de width columnas, degradando a una
// caja de código segura si el dialecto no es soportado o no hay aristas válidas.
func RenderMermaid(src string, width int, noColor bool) string {
	return RenderMermaidWithPalette(src, width, noColor, nil)
}

// RenderMermaidWithPalette es RenderMermaid con los colores del tema activo.
func RenderMermaidWithPalette(src string, width int, noColor bool, pal *Palette) string {
	st := resolveStyles(pal)
	if width < 24 {
		width = 24
	}
	// El código Mermaid no es confiable: sin caracteres de control (HCD-123).
	src = sanitizeText(src)
	rawLines := strings.Split(strings.ReplaceAll(strings.TrimSpace(src), "\r\n", "\n"), "\n")
	if len(rawLines) == 0 || strings.TrimSpace(rawLines[0]) == "" {
		return framedMermaidSource("mermaid", src, width, st, noColor)
	}
	header := strings.TrimSpace(rawLines[0])
	low := strings.ToLower(header)
	body := rawLines[1:]

	switch {
	case strings.HasPrefix(low, "flowchart") || strings.HasPrefix(low, "graph"):
		if out, ok := renderRelationDiagram("flowchart", body, flowEdgeRe, true, width, st, noColor); ok {
			return out
		}
	case strings.HasPrefix(low, "sequencediagram"):
		if out, ok := renderSequenceDiagram(body, width, st, noColor); ok {
			return out
		}
	case strings.HasPrefix(low, "statediagram"):
		if out, ok := renderRelationDiagram("stateDiagram", body, stateRe, false, width, st, noColor); ok {
			return out
		}
	case strings.HasPrefix(low, "classdiagram"):
		if out, ok := renderRelationDiagram("classDiagram", body, classRe, false, width, st, noColor); ok {
			return out
		}
	case strings.HasPrefix(low, "erdiagram"):
		if out, ok := renderRelationDiagram("erDiagram", body, erRe, false, width, st, noColor); ok {
			return out
		}
	}
	return framedMermaidSource("mermaid", src, width, st, noColor)
}

func renderRelationDiagram(title string, body []string, re *regexp.Regexp, hasLabels bool, width int, st styles, noColor bool) (string, bool) {
	labels := map[string]string{}
	type edge struct{ from, to, label string }
	var edges []edge

	for _, line := range body {
		m := re.FindStringSubmatch(line)
		if m == nil {
			continue
		}
		if hasLabels {
			fromID, fromLbl, edgeLbl, toID, toLbl := m[1], strings.TrimSpace(m[2]), strings.TrimSpace(m[3]), m[4], strings.TrimSpace(m[5])
			if fromLbl != "" {
				labels[fromID] = fromLbl
			}
			if toLbl != "" {
				labels[toID] = toLbl
			}
			edges = append(edges, edge{from: fromID, to: toID, label: edgeLbl})
		} else {
			edges = append(edges, edge{from: m[1], to: m[2], label: strings.TrimSpace(m[3])})
		}
	}
	if len(edges) == 0 {
		return "", false
	}

	resolve := func(id string) string {
		if id == "[*]" {
			return "●"
		}
		if lbl, ok := labels[id]; ok && lbl != "" {
			return lbl
		}
		return id
	}

	innerW := width - 4
	var rows []string
	rows = append(rows, framedHeader(title, width, st, noColor))
	for _, e := range edges {
		a := "[" + resolve(e.from) + "]"
		b := "[" + resolve(e.to) + "]"
		arrow := paint(" ───▶ ", st.muted, noColor)
		if e.label != "" {
			arrow = paint(" ──(", st.muted, noColor) + paint(e.label, st.text, noColor) + paint(")──▶ ", st.muted, noColor)
		}
		line := paint(a, st.accent, noColor) + arrow + paint(b, st.text, noColor)
		rows = append(rows, framedRow(line, innerW, st, noColor))
	}
	rows = append(rows, paint("╰"+strings.Repeat("─", width-2)+"╯", st.border, noColor))
	return strings.Join(rows, "\n"), true
}

// seqArrow traduce la flecha de Mermaid: continua o discontinua (--), con
// punta llena (>>), cruz (x) o abierta asíncrona ()).
func seqArrow(a string) string {
	line := "───"
	if strings.HasPrefix(a, "--") {
		line = "┄┄┄"
	}
	switch {
	case strings.HasSuffix(a, "x"):
		return " " + line + "× "
	case strings.HasSuffix(a, ")"):
		return " " + line + "› " // ▷ no existe en FiraCode Nerd Font
	}
	return " " + line + "▶ "
}

func renderSequenceDiagram(body []string, width int, st styles, noColor bool) (string, bool) {
	type msg struct{ from, arrow, to, text string }
	var msgs []msg
	for _, line := range body {
		m := seqEdgeRe.FindStringSubmatch(line)
		if m == nil {
			continue
		}
		msgs = append(msgs, msg{from: m[1], arrow: m[2], to: m[3], text: strings.TrimSpace(m[4])})
	}
	if len(msgs) == 0 {
		return "", false
	}
	innerW := width - 4
	var rows []string
	rows = append(rows, framedHeader("sequenceDiagram", width, st, noColor))
	for _, m := range msgs {
		line := paint(m.from, st.accent, noColor) +
			paint(seqArrow(m.arrow), st.muted, noColor) +
			paint(m.to, st.text, noColor) +
			paint(": ", st.muted, noColor) +
			paint(m.text, st.muted, noColor)
		rows = append(rows, framedRow(line, innerW, st, noColor))
	}
	rows = append(rows, paint("╰"+strings.Repeat("─", width-2)+"╯", st.border, noColor))
	return strings.Join(rows, "\n"), true
}

func framedHeader(title string, width int, st styles, noColor bool) string {
	innerW := width - 4
	t := truncatePlain("◆ "+title, maxInt(4, innerW-2))
	fill := maxInt(1, innerW-visibleWidth(t)-1)
	return paint("╭─ ", st.border, noColor) + paint(t, st.accentB, noColor) + paint(" "+strings.Repeat("─", fill)+"╮", st.border, noColor)
}

func framedRow(content string, innerW int, st styles, noColor bool) string {
	clipped := truncateANSI(content, innerW)
	return paint("│ ", st.border, noColor) + padRight(clipped, innerW) + paint(" │", st.border, noColor)
}

func framedMermaidSource(title, src string, width int, st styles, noColor bool) string {
	innerW := width - 4
	rows := []string{framedHeader(title, width, st, noColor)}
	for _, line := range strings.Split(strings.ReplaceAll(strings.TrimRight(src, "\n"), "\r\n", "\n"), "\n") {
		rows = append(rows, framedRow(paint(truncatePlain(line, innerW), st.muted, noColor), innerW, st, noColor))
	}
	rows = append(rows, paint("╰"+strings.Repeat("─", width-2)+"╯", st.border, noColor))
	return strings.Join(rows, "\n")
}

// RunRenderMermaid ejecuta el subcomando CLI `pi-gomemory-setup render-mermaid`.
func RunRenderMermaid(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("render-mermaid", flag.ContinueOnError)
	fs.SetOutput(stderr)
	width := fs.Int("width", 80, "ancho máximo en columnas")
	noColor := fs.Bool("no-color", false, "desactivar colores ANSI")
	paletteJSON := fs.String("palette", "", "colores del tema en JSON (secuencias SGR por rol)")
	if err := fs.Parse(args); err != nil {
		return 2
	}
	var pal *Palette
	if strings.TrimSpace(*paletteJSON) != "" {
		pal = &Palette{}
		if err := json.Unmarshal([]byte(*paletteJSON), pal); err != nil {
			fmt.Fprintf(stderr, "render-mermaid: --palette inválido: %v\n", err)
			return 2
		}
	}
	raw, err := io.ReadAll(io.LimitReader(stdin, 1<<20))
	if err != nil {
		fmt.Fprintf(stderr, "render-mermaid: leer stdin: %v\n", err)
		return 1
	}
	fmt.Fprintln(stdout, RenderMermaidWithPalette(string(raw), *width, *noColor, pal))
	return 0
}
