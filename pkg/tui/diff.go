package tui

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"strings"
)

// DiffRequest es el payload JSON para `pi-gomemory-setup render-diff`.
type DiffRequest struct {
	Path   string `json:"path"`
	Before string `json:"before"`
	After  string `json:"after"`
	// Palette lleva los colores del tema activo de Pi (opcional, HCD-101).
	Palette *Palette `json:"palette,omitempty"`
}

// DiffOptions controla el formato visual de RenderDiff.
type DiffOptions struct {
	Mode     string // "auto" | "split" | "unified"
	Width    int
	MaxLines int
	NoColor  bool
}

type diffOp struct {
	kind    byte // ' ', '-', '+'
	oldLine int
	newLine int
	text    string
}

func splitDiffLines(s string) []string {
	if s == "" {
		return nil
	}
	s = strings.ReplaceAll(s, "\r\n", "\n")
	lines := strings.Split(s, "\n")
	if len(lines) > 0 && lines[len(lines)-1] == "" {
		lines = lines[:len(lines)-1]
	}
	return lines
}

// computeLineDiff calcula las operaciones de diff línea a línea con LCS acotado.
func computeLineDiff(before, after []string) []diffOp {
	// Prefijo y sufijo comunes para acelerar archivos grandes.
	prefix := 0
	for prefix < len(before) && prefix < len(after) && before[prefix] == after[prefix] {
		prefix++
	}
	suffix := 0
	for suffix < len(before)-prefix && suffix < len(after)-prefix &&
		before[len(before)-1-suffix] == after[len(after)-1-suffix] {
		suffix++
	}

	var ops []diffOp
	for i := 0; i < prefix; i++ {
		ops = append(ops, diffOp{kind: ' ', oldLine: i + 1, newLine: i + 1, text: before[i]})
	}

	midA := before[prefix : len(before)-suffix]
	midB := after[prefix : len(after)-suffix]

	// Cota de seguridad para archivos enormes (>1200 líneas cambiadas): emite bloque lineal.
	if len(midA)*len(midB) > 1_500_000 {
		for i, l := range midA {
			ops = append(ops, diffOp{kind: '-', oldLine: prefix + i + 1, text: l})
		}
		for i, l := range midB {
			ops = append(ops, diffOp{kind: '+', newLine: prefix + i + 1, text: l})
		}
	} else {
		n, m := len(midA), len(midB)
		dp := make([][]int, n+1)
		for i := range dp {
			dp[i] = make([]int, m+1)
		}
		for i := n - 1; i >= 0; i-- {
			for j := m - 1; j >= 0; j-- {
				if midA[i] == midB[j] {
					dp[i][j] = dp[i+1][j+1] + 1
				} else if dp[i+1][j] >= dp[i][j+1] {
					dp[i][j] = dp[i+1][j]
				} else {
					dp[i][j] = dp[i][j+1]
				}
			}
		}
		i, j := 0, 0
		for i < n || j < m {
			if i < n && j < m && midA[i] == midB[j] {
				ops = append(ops, diffOp{kind: ' ', oldLine: prefix + i + 1, newLine: prefix + j + 1, text: midA[i]})
				i++
				j++
			} else if i < n && (j == m || dp[i+1][j] >= dp[i][j+1]) {
				ops = append(ops, diffOp{kind: '-', oldLine: prefix + i + 1, text: midA[i]})
				i++
			} else {
				ops = append(ops, diffOp{kind: '+', newLine: prefix + j + 1, text: midB[j]})
				j++
			}
		}
	}

	for k := 0; k < suffix; k++ {
		oi := len(before) - suffix + k
		ni := len(after) - suffix + k
		ops = append(ops, diffOp{kind: ' ', oldLine: oi + 1, newLine: ni + 1, text: before[oi]})
	}
	return ops
}

// RenderDiff renderiza un diff estilo Claude Code (barras ┃, resumen +N −M, split o unified).
func RenderDiff(req DiffRequest, opts DiffOptions) string {
	width := opts.Width
	if width < 40 {
		width = 80
	}
	maxLines := opts.MaxLines
	if maxLines <= 0 {
		maxLines = 24
	}
	mode := strings.ToLower(strings.TrimSpace(opts.Mode))
	if mode == "" || mode == "auto" {
		if width >= 120 {
			mode = "split"
		} else {
			mode = "unified"
		}
	}

	// El payload no es confiable: ningún carácter de control llega al terminal (HCD-123).
	req.Path = sanitizeLine(req.Path)
	ops := computeLineDiff(splitDiffLines(sanitizeText(req.Before)), splitDiffLines(sanitizeText(req.After)))
	added, removed := 0, 0
	for _, op := range ops {
		if op.kind == '+' {
			added++
		} else if op.kind == '-' {
			removed++
		}
	}

	st := resolveStyles(req.Palette)
	pathLabel := strings.TrimSpace(req.Path)
	if pathLabel == "" {
		pathLabel = "(sin ruta)"
	}
	header := fmt.Sprintf("%s %s %s %s",
		paint("◆", st.accent, opts.NoColor),
		paint(truncatePlain(pathLabel, maxInt(10, width-24)), st.textB, opts.NoColor),
		paint(fmt.Sprintf("+%d", added), st.added, opts.NoColor),
		paint(fmt.Sprintf("−%d", removed), st.removed, opts.NoColor),
	)

	var body []string
	if mode == "split" {
		body = renderSplitOps(ops, width, st, opts.NoColor)
	} else {
		body = renderUnifiedOps(ops, width, st, opts.NoColor)
	}

	lines := []string{truncateANSI(header, width)}
	if len(body) > maxLines {
		omitted := len(body) - maxLines
		lines = append(lines, body[:maxLines]...)
		lines = append(lines, paint(fmt.Sprintf("  … +%d líneas más", omitted), st.muted, opts.NoColor))
	} else {
		lines = append(lines, body...)
	}
	return strings.Join(lines, "\n")
}

func renderUnifiedOps(ops []diffOp, width int, st styles, noColor bool) []string {
	var out []string
	textW := maxInt(10, width-9)
	for _, op := range ops {
		num := op.newLine
		if op.kind == '-' {
			num = op.oldLine
		}
		ln := paint(fmt.Sprintf("%4d", num), st.dim, noColor)
		txt := truncatePlain(strings.ReplaceAll(op.text, "\t", "  "), textW)
		switch op.kind {
		case '+':
			out = append(out, paint("┃", st.added, noColor)+" "+ln+" "+paint("+ "+txt, st.added, noColor))
		case '-':
			out = append(out, paint("┃", st.removed, noColor)+" "+ln+" "+paint("− "+txt, st.removed, noColor))
		default:
			out = append(out, paint("│", st.dim, noColor)+" "+ln+" "+paint("  "+txt, st.context, noColor))
		}
	}
	return out
}

func renderSplitOps(ops []diffOp, width int, st styles, noColor bool) []string {
	colW := (width - 3) / 2
	textW := maxInt(8, colW-7)
	sep := paint(" │ ", st.dim, noColor)

	// La columna derecha no se rellena: sin espacios sobrantes al final de línea.
	row := func(left, right string) string {
		return strings.TrimRight(left+sep+right, " ")
	}
	fmtSide := func(op *diffOp) string {
		if op == nil {
			return strings.Repeat(" ", colW)
		}
		num := op.oldLine
		if op.kind == '+' {
			num = op.newLine
		}
		ln := paint(fmt.Sprintf("%4d", num), st.dim, noColor)
		txt := truncatePlain(strings.ReplaceAll(op.text, "\t", "  "), textW)
		var cell string
		switch op.kind {
		case '+':
			cell = paint("┃", st.added, noColor) + " " + ln + " " + paint(txt, st.added, noColor)
		case '-':
			cell = paint("┃", st.removed, noColor) + " " + ln + " " + paint(txt, st.removed, noColor)
		default:
			cell = paint(" ", st.dim, noColor) + " " + ln + " " + paint(txt, st.context, noColor)
		}
		return padRight(truncateANSI(cell, colW), colW)
	}

	var out []string
	for i := 0; i < len(ops); {
		if ops[i].kind == ' ' {
			op := ops[i]
			out = append(out, row(fmtSide(&op), fmtSide(&op)))
			i++
			continue
		}
		var dels, adds []diffOp
		for i < len(ops) && ops[i].kind != ' ' {
			if ops[i].kind == '-' {
				dels = append(dels, ops[i])
			} else {
				adds = append(adds, ops[i])
			}
			i++
		}
		rows := maxInt(len(dels), len(adds))
		for r := 0; r < rows; r++ {
			var l, rr *diffOp
			if r < len(dels) {
				l = &dels[r]
			}
			if r < len(adds) {
				rr = &adds[r]
			}
			out = append(out, row(fmtSide(l), fmtSide(rr)))
		}
	}
	return out
}

// RunRenderDiff ejecuta el subcomando CLI `pi-gomemory-setup render-diff`.
func RunRenderDiff(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("render-diff", flag.ContinueOnError)
	fs.SetOutput(stderr)
	mode := fs.String("mode", "auto", "modo de vista: auto | split | unified")
	width := fs.Int("width", 100, "ancho máximo en columnas")
	maxLines := fs.Int("max-lines", 24, "máximo de líneas antes de colapsar")
	noColor := fs.Bool("no-color", false, "desactivar colores ANSI")
	if err := fs.Parse(args); err != nil {
		return 2
	}
	raw, err := io.ReadAll(io.LimitReader(stdin, 4<<20))
	if err != nil {
		fmt.Fprintf(stderr, "render-diff: leer stdin: %v\n", err)
		return 1
	}
	var req DiffRequest
	if err := json.Unmarshal(raw, &req); err != nil {
		fmt.Fprintf(stderr, "render-diff: JSON inválido: %v\n", err)
		return 2
	}
	fmt.Fprintln(stdout, RenderDiff(req, DiffOptions{
		Mode:     *mode,
		Width:    *width,
		MaxLines: *maxLines,
		NoColor:  *noColor,
	}))
	return 0
}
