package tui

import (
	"fmt"
	"math"
	"regexp"
	"strings"
	"unicode"
)

// Paleta por defecto de gomemory (alineada con agy-gomemory/DESIGN.md). Se usa
// cuando la extensión no envía los colores del tema activo de Pi.
const (
	ansiReset   = "\x1b[0m"
	ansiAccent  = "\x1b[38;2;34;227;247m"
	ansiText    = "\x1b[38;2;229;244;255m"
	ansiMuted   = "\x1b[38;2;145;169;197m"
	ansiWarning = "\x1b[38;2;244;198;107m"
	ansiError   = "\x1b[38;2;255;119;127m"
	ansiSuccess = "\x1b[38;2;106;224;156m"
	ansiDim     = "\x1b[38;2;99;120;151m"
	ansiBold    = "\x1b[1m"
)

// Palette lleva las secuencias SGR de apertura del tema activo de Pi
// (`theme.getFgAnsi(token)`). Cualquier rol vacío o que no sea una secuencia
// SGR válida usa el color por defecto de gomemory (HCD-101).
type Palette struct {
	Accent  string `json:"accent,omitempty"`
	Text    string `json:"text,omitempty"`
	Muted   string `json:"muted,omitempty"`
	Dim     string `json:"dim,omitempty"`
	Border  string `json:"border,omitempty"`
	Success string `json:"success,omitempty"`
	Warning string `json:"warning,omitempty"`
	Error   string `json:"error,omitempty"`
	Added   string `json:"added,omitempty"`
	Removed string `json:"removed,omitempty"`
	Context string `json:"context,omitempty"`
}

// sgrRe acepta solo secuencias Select Graphic Rendition (ESC [ … m): nada de
// OSC, borrado de pantalla ni movimientos de cursor llegados por stdin.
var sgrRe = regexp.MustCompile(`^(\x1b\[[0-9;:]{0,32}m){1,3}$`)

// styles son los colores resueltos que usan los motores de render.
type styles struct {
	accent, accentB, text, textB, muted, dim, border string
	success, warning, warningB, errorC, errorB       string
	added, removed, context                          string
}

func pick(seq, fallback string) string {
	if seq != "" && sgrRe.MatchString(seq) {
		return seq
	}
	return fallback
}

func resolveStyles(p *Palette) styles {
	var in Palette
	if p != nil {
		in = *p
	}
	s := styles{
		accent:  pick(in.Accent, ansiAccent),
		text:    pick(in.Text, ansiText),
		muted:   pick(in.Muted, ansiMuted),
		dim:     pick(in.Dim, ansiDim),
		success: pick(in.Success, ansiSuccess),
		warning: pick(in.Warning, ansiWarning),
		errorC:  pick(in.Error, ansiError),
	}
	s.border = pick(in.Border, s.dim)
	s.added = pick(in.Added, s.success)
	s.removed = pick(in.Removed, s.errorC)
	s.context = pick(in.Context, s.muted)
	s.accentB = ansiBold + s.accent
	s.textB = ansiBold + s.text
	s.warningB = ansiBold + s.warning
	s.errorB = ansiBold + s.errorC
	return s
}

var ansiRe = regexp.MustCompile(`\x1b\[[0-9;:]*m`)

func paint(text, code string, noColor bool) string {
	if noColor || text == "" {
		return text
	}
	return code + text + ansiReset
}

func stripANSI(s string) string {
	return ansiRe.ReplaceAllString(s, "")
}

// wideRanges cubre los bloques de anchura doble de Unicode (East Asian Wide y
// Fullwidth) y los emoji de presentación, que la terminal dibuja en 2 columnas.
var wideRanges = [][2]rune{
	{0x1100, 0x115F}, {0x2E80, 0x303E}, {0x3041, 0x33FF}, {0x3400, 0x4DBF},
	{0x4E00, 0x9FFF}, {0xA000, 0xA4CF}, {0xA960, 0xA97F}, {0xAC00, 0xD7A3},
	{0xF900, 0xFAFF}, {0xFE10, 0xFE19}, {0xFE30, 0xFE6F}, {0xFF00, 0xFF60},
	{0xFFE0, 0xFFE6}, {0x1F300, 0x1F64F}, {0x1F900, 0x1F9FF}, {0x1FA70, 0x1FAFF},
	{0x20000, 0x2FFFD}, {0x30000, 0x3FFFD},
}

// runeWidth devuelve las columnas de terminal de r: 0 para marcas combinantes
// y de formato, 2 para anchura de Asia oriental y 1 para el resto.
func runeWidth(r rune) int {
	if r == 0x200D || (r >= 0xFE00 && r <= 0xFE0F) || unicode.Is(unicode.Mn, r) || unicode.Is(unicode.Me, r) || unicode.Is(unicode.Cf, r) {
		return 0
	}
	for _, rg := range wideRanges {
		if r >= rg[0] && r <= rg[1] {
			return 2
		}
	}
	return 1
}

func plainWidth(s string) int {
	w := 0
	for _, r := range s {
		w += runeWidth(r)
	}
	return w
}

func visibleWidth(s string) int {
	return plainWidth(stripANSI(s))
}

// truncatePlain recorta s a maxW columnas, con «…» al final si recorta.
func truncatePlain(s string, maxW int) string {
	if maxW <= 0 {
		return ""
	}
	if plainWidth(s) <= maxW {
		return s
	}
	if maxW == 1 {
		return "…"
	}
	var b strings.Builder
	w := 0
	for _, r := range s {
		rw := runeWidth(r)
		if w+rw > maxW-1 {
			break
		}
		b.WriteRune(r)
		w += rw
	}
	return b.String() + "…"
}

// truncateANSI recorta a maxW columnas conservando los colores ya aplicados.
func truncateANSI(s string, maxW int) string {
	if maxW <= 0 {
		return ""
	}
	if visibleWidth(s) <= maxW {
		return s
	}
	var b strings.Builder
	w := 0
	for i := 0; i < len(s); {
		if loc := ansiRe.FindStringIndex(s[i:]); loc != nil && loc[0] == 0 {
			b.WriteString(s[i : i+loc[1]])
			i += loc[1]
			continue
		}
		r := []rune(s[i:min(len(s), i+4)])[0]
		rw := runeWidth(r)
		if w+rw > maxW-1 {
			break
		}
		b.WriteRune(r)
		w += rw
		i += len(string(r))
	}
	return b.String() + "…" + ansiReset
}

// controlPicture devuelve el símbolo visible de un carácter de control: el
// bloque Control Pictures para C0 (␛, ␇, ␍…) y DEL (␡), y � para C1.
func controlPicture(r rune) rune {
	switch {
	case r < 0x20:
		return 0x2400 + r
	case r == 0x7f:
		return 0x2421
	default:
		return unicode.ReplacementChar
	}
}

// sanitizeText neutraliza los caracteres de control de un texto multilínea no
// confiable (H-04, HCD-123): conserva \t y \n, normaliza \r\n y sustituye el
// resto (ESC, BEL, CR suelto, C1…) por su símbolo visible, de modo que ninguna
// secuencia del payload llegue al terminal.
func sanitizeText(s string) string {
	s = strings.ReplaceAll(s, "\r\n", "\n")
	return strings.Map(func(r rune) rune {
		if r == '\t' || r == '\n' || !unicode.IsControl(r) {
			return r
		}
		return controlPicture(r)
	}, s)
}

// sanitizeLine es sanitizeText para campos de una sola línea (ruta, modelo,
// categoría): también el salto de línea se muestra como símbolo.
func sanitizeLine(s string) string {
	return strings.Map(func(r rune) rune {
		if r == '\t' || !unicode.IsControl(r) {
			return r
		}
		return controlPicture(r)
	}, s)
}

func padRight(s string, target int) string {
	w := visibleWidth(s)
	if w >= target {
		return s
	}
	return s + strings.Repeat(" ", target-w)
}

func formatCompact(n int) string {
	if n < 0 {
		n = 0
	}
	if n < 1000 {
		return fmt.Sprintf("%d", n)
	}
	if n < 1_000_000 {
		return fmt.Sprintf("%.1fk", float64(n)/1000.0)
	}
	return fmt.Sprintf("%.2fM", float64(n)/1_000_000.0)
}

func renderBar(ratio float64, cells int, st styles, noColor bool) string {
	if cells < 4 {
		cells = 4
	}
	r := math.Max(0, math.Min(1, ratio))
	filled := int(math.Round(r * float64(cells)))
	if r > 0 && filled == 0 {
		filled = 1
	}
	if filled > cells {
		filled = cells
	}
	color := st.accent
	if r >= 0.8 {
		color = st.errorC
	} else if r >= 0.5 {
		color = st.warning
	}
	return paint(strings.Repeat("━", filled), color, noColor) +
		paint(strings.Repeat("─", cells-filled), st.dim, noColor)
}
