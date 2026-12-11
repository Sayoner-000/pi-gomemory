package installer

import (
	"errors"
	"fmt"
	"io"
	"os"
	"regexp"
	"strings"
	"unicode/utf8"

	"golang.org/x/term"
)

// ErrWizardCancelled se devuelve cuando el usuario cancela el asistente con Esc/Ctrl+C o Cancelar.
var ErrWizardCancelled = errors.New("asistente cancelado por el usuario")

// WizardDecision representa la respuesta en una caja de confirmación estilo OpenCode.
type WizardDecision int

const (
	DecisionApply WizardDecision = iota
	DecisionSkip
	DecisionCancel
)

// WizardOption representa una opción seleccionable en Select o MultiSelect.
type WizardOption struct {
	Value       string
	Label       string
	Description string
	Swatches    []string
	Locked      bool // true para elementos obligatorios que no se pueden desmarcar
}

type ttyPainter struct {
	pal   Palette
	color bool
}

func (p ttyPainter) Paint(role, text string, bold bool) string {
	if !p.color {
		return text
	}
	r, g, b := HexToRGB(p.pal.Color(role))
	if bold {
		return fmt.Sprintf("\x1b[1;38;2;%d;%d;%dm%s\x1b[0m", r, g, b, text)
	}
	return fmt.Sprintf("\x1b[38;2;%d;%d;%dm%s\x1b[0m", r, g, b, text)
}

func (p ttyPainter) Chip(bgRole, fgRole, text string, bold bool) string {
	if !p.color {
		return "[" + text + "]"
	}
	br, bg, bb := HexToRGB(p.pal.Color(bgRole))
	fr, fg, fb := HexToRGB(p.pal.Color(fgRole))
	weight := ""
	if bold {
		weight = "1;"
	}
	return fmt.Sprintf("\x1b[%s38;2;%d;%d;%d;48;2;%d;%d;%dm %s \x1b[0m", weight, fr, fg, fb, br, bg, bb, text)
}

func (p ttyPainter) PowerlineChip(bgRole, fgRole, text string, bold bool) string {
	if !p.color {
		return "[" + text + "]"
	}
	br, bg, bb := HexToRGB(p.pal.Color(bgRole))
	fr, fg, fb := HexToRGB(p.pal.Color(fgRole))
	weight := ""
	if bold {
		weight = "1;"
	}
	leftCap := fmt.Sprintf("\x1b[38;2;%d;%d;%dm\uE0B6\x1b[0m", br, bg, bb)
	rightCap := fmt.Sprintf("\x1b[38;2;%d;%d;%dm\uE0B4\x1b[0m", br, bg, bb)
	body := fmt.Sprintf("\x1b[%s38;2;%d;%d;%d;48;2;%d;%d;%dm %s \x1b[0m", weight, fr, fg, fb, br, bg, bb, text)
	return leftCap + body + rightCap
}

var ansiCSIRe = regexp.MustCompile(`\x1b\[[0-9;]*[a-zA-Z]`)

func visibleWidth(s string) int {
	plain := ansiCSIRe.ReplaceAllString(s, "")
	return utf8.RuneCountInString(plain)
}

func padRightVisible(s string, width int) string {
	w := visibleWidth(s)
	if w >= width {
		return s
	}
	return s + strings.Repeat(" ", width-w)
}

type ttyUI struct {
	in      io.Reader
	out     io.Writer
	width   int
	pal     Palette
	color   bool
	pending []byte
}

func newTTYUI(in io.Reader, out io.Writer, initialTheme string) *ttyUI {
	pal, err := ResolvePalette(initialTheme)
	if err != nil {
		pal, _ = ResolvePalette(DefaultThemeName)
	}
	noColor := os.Getenv("NO_COLOR") != ""
	ui := &ttyUI{in: in, out: out, width: 100, pal: pal, color: !noColor}
	ui.refreshWidth()
	return ui
}

func (u *ttyUI) refreshWidth() {
	if out, ok := u.out.(*os.File); ok {
		if width, _, err := term.GetSize(int(out.Fd())); err == nil && width > 0 {
			u.width = width
		}
	}
}

// clipWizardRow preserves complete ANSI sequences and avoids terminal wraps,
// so one printed row is also one row to erase on the next frame.
func clipWizardRow(line string, width int) string {
	if visibleWidth(line) <= width {
		return line
	}
	if width < 1 {
		return ""
	}
	var row strings.Builder
	cols := 0
	for len(line) > 0 && cols < width-1 {
		if line[0] == '\x1b' {
			if m := ansiCSIRe.FindStringIndex(line); m != nil && m[0] == 0 {
				row.WriteString(line[:m[1]])
				line = line[m[1]:]
				continue
			}
		}
		_, size := utf8.DecodeRuneInString(line)
		row.WriteString(line[:size])
		line = line[size:]
		cols++
	}
	if strings.ContainsRune(row.String(), '\x1b') {
		row.WriteString("\x1b[0m")
	}
	return row.String() + "…"
}

func (u *ttyUI) printFrame(lines []string) int {
	u.refreshWidth()
	for _, line := range lines {
		fmt.Fprintln(u.out, clipWizardRow(line, u.width))
	}
	return len(lines)
}

func (u *ttyUI) p() ttyPainter {
	return ttyPainter{pal: u.pal, color: u.color}
}

func (u *ttyUI) readByte(isTTY bool) (byte, error) {
	if len(u.pending) > 0 {
		b := u.pending[0]
		u.pending = u.pending[1:]
		return b, nil
	}
	if isTTY {
		var buf [16]byte
		n, err := u.in.Read(buf[:])
		if err != nil {
			return 0, err
		}
		if n == 0 {
			return 0, io.EOF
		}
		if n > 1 {
			u.pending = append(u.pending, buf[1:n]...)
		}
		return buf[0], nil
	}
	var b [1]byte
	if _, err := u.in.Read(b[:]); err != nil {
		return 0, err
	}
	return b[0], nil
}

func (u *ttyUI) readKey() (string, error) {
	isTTY := false
	if inFile, ok := u.in.(*os.File); ok && term.IsTerminal(int(inFile.Fd())) {
		isTTY = true
		oldState, err := term.MakeRaw(int(inFile.Fd()))
		if err != nil {
			return "", err
		}
		defer func() { _ = term.Restore(int(inFile.Fd()), oldState) }()
	}

	b0, err := u.readByte(isTTY)
	if err != nil {
		if errors.Is(err, io.EOF) {
			return "", ErrWizardCancelled
		}
		return "", err
	}
	switch b0 {
	case 3:
		return "ctrl+c", nil
	case 13, 10:
		return "enter", nil
	case ' ':
		return "space", nil
	case 9:
		return "tab", nil
	case 27:
		if len(u.pending) == 0 && !hasPendingByte(u.in, 50) {
			return "esc", nil
		}
		b1, err := u.readByte(isTTY)
		if err != nil {
			return "esc", nil
		}
		if b1 == '[' || b1 == 'O' {
			b2, err := u.readByte(isTTY)
			if err != nil {
				return "", nil
			}
			switch b2 {
			case 'A':
				return "up", nil
			case 'B':
				return "down", nil
			case 'C':
				return "right", nil
			case 'D':
				return "left", nil
			default:
				// Descarta el resto de secuencias CSI desconocidas (p. ej. foco, rueda o modificadores)
				// para no interpretarlas como cancelación.
				u.pending = u.pending[:0]
				return "", nil
			}
		}
		return "", nil
	case 'k', 'K':
		return "up", nil
	case 'j', 'J':
		return "down", nil
	case 'h', 'H':
		return "left", nil
	case 'l', 'L':
		return "right", nil
	case 'q', 'Q':
		return "esc", nil
	}
	return string(b0), nil
}

func (u *ttyUI) clearLines(n int) {
	if n <= 0 {
		return
	}
	fmt.Fprintf(u.out, "\x1b[%dA\x1b[J", n)
}

func (u *ttyUI) renderSwatches(hexes []string) string {
	if !u.color || len(hexes) == 0 {
		return ""
	}
	var b strings.Builder
	for _, h := range hexes {
		r, g, bl := HexToRGB(h)
		fmt.Fprintf(&b, "\x1b[38;2;%d;%d;%dm■\x1b[0m", r, g, bl)
	}
	return b.String()
}

func (u *ttyUI) Select(title string, options []WizardOption, initial int, previewFn func(val string) []string) (string, error) {
	if len(options) == 0 {
		return "", fmt.Errorf("Select sin opciones para %s", title)
	}
	idx := initial
	if idx < 0 || idx >= len(options) {
		idx = 0
	}
	prevLines := 0

	for {
		u.clearLines(prevLines)
		p := u.p()
		rail := p.Paint("dim", "│", false)
		var lines []string
		lines = append(lines, fmt.Sprintf("%s  %s %s",
			p.Paint("accent", "◆", true),
			p.Paint("text", title, true),
			p.Paint("muted", "(↑/↓ mover · Enter confirmar · Esc cancelar)", false),
		))
		for i, opt := range options {
			bullet := p.Paint("dim", "○", false)
			lbl := p.Paint("muted", fmt.Sprintf("%-14s", opt.Label), false)
			if i == idx {
				bullet = p.Paint("accent", "●", true)
				lbl = p.Paint("text", fmt.Sprintf("%-14s", opt.Label), true)
			}
			sw := u.renderSwatches(opt.Swatches)
			if sw != "" {
				sw = sw + "  "
			}
			lines = append(lines, fmt.Sprintf("%s  %s %s %s%s", rail, bullet, lbl, sw, p.Paint("muted", opt.Description, false)))
		}
		if previewFn != nil {
			lines = append(lines, rail)
			lines = append(lines, fmt.Sprintf("%s  %s", rail, p.Paint("muted", "Vista previa en vivo:", false)))
			for _, pl := range previewFn(options[idx].Value) {
				lines = append(lines, fmt.Sprintf("%s  %s", rail, pl))
			}
		}
		prevLines = u.printFrame(lines)

		key, err := u.readKey()
		if err != nil {
			return "", err
		}
		switch key {
		case "up":
			idx = (idx - 1 + len(options)) % len(options)
		case "down":
			idx = (idx + 1) % len(options)
		case "enter":
			u.clearLines(prevLines)
			fmt.Fprintf(u.out, "%s  %s %s %s\n",
				p.Paint("accent", "◇", false),
				p.Paint("text", title, false),
				p.Paint("dim", "·", false),
				p.Paint("accent", options[idx].Label, true),
			)
			fmt.Fprintln(u.out, rail)
			return options[idx].Value, nil
		case "esc", "ctrl+c":
			u.clearLines(prevLines)
			return "", ErrWizardCancelled
		}
	}
}

func (u *ttyUI) MultiSelect(title string, options []WizardOption, selected map[string]bool) (map[string]bool, error) {
	if len(options) == 0 {
		return map[string]bool{}, nil
	}
	idx := 0
	state := map[string]bool{}
	for _, opt := range options {
		state[opt.Value] = selected[opt.Value] || opt.Locked
	}
	prevLines := 0

	for {
		u.clearLines(prevLines)
		p := u.p()
		rail := p.Paint("dim", "│", false)
		var lines []string
		lines = append(lines, fmt.Sprintf("%s  %s %s",
			p.Paint("accent", "◆", true),
			p.Paint("text", title, true),
			p.Paint("muted", "(↑/↓ mover · Espacio marcar · Enter confirmar)", false),
		))
		for i, opt := range options {
			box := p.Paint("dim", "◻", false)
			if state[opt.Value] {
				if opt.Locked {
					box = p.Paint("lila", "◼", true)
				} else {
					box = p.Paint("accent", "◼", true)
				}
			}
			cursor := " "
			lbl := p.Paint("muted", fmt.Sprintf("%-16s", opt.Label), false)
			if i == idx {
				cursor = p.Paint("accent", "›", true)
				lbl = p.Paint("text", fmt.Sprintf("%-16s", opt.Label), true)
			}
			suffix := ""
			if opt.Locked {
				suffix = " " + p.Paint("lila", "[obligatorio]", false)
			}
			lines = append(lines, fmt.Sprintf("%s %s %s %s %s%s", rail, cursor, box, lbl, p.Paint("muted", opt.Description, false), suffix))
		}
		prevLines = u.printFrame(lines)

		key, err := u.readKey()
		if err != nil {
			return nil, err
		}
		switch key {
		case "up":
			idx = (idx - 1 + len(options)) % len(options)
		case "down":
			idx = (idx + 1) % len(options)
		case "space":
			opt := options[idx]
			if !opt.Locked {
				state[opt.Value] = !state[opt.Value]
			}
		case "enter":
			u.clearLines(prevLines)
			var chosen []string
			for _, opt := range options {
				if state[opt.Value] {
					chosen = append(chosen, opt.Label)
				}
			}
			summary := "ninguno"
			if len(chosen) > 0 {
				summary = strings.Join(chosen, ", ")
			}
			fmt.Fprintf(u.out, "%s  %s %s %s\n",
				p.Paint("accent", "◇", false),
				p.Paint("text", title, false),
				p.Paint("dim", "·", false),
				p.Paint("accent", summary, true),
			)
			fmt.Fprintln(u.out, rail)
			return state, nil
		case "esc", "ctrl+c":
			u.clearLines(prevLines)
			return nil, ErrWizardCancelled
		}
	}
}

func (u *ttyUI) ConfirmBox(title string, details []string, allowSkip bool) (WizardDecision, error) {
	choices := []struct {
		dec   WizardDecision
		label string
	}{
		{DecisionApply, "Aplicar"},
	}
	if allowSkip {
		choices = append(choices, struct {
			dec   WizardDecision
			label string
		}{DecisionSkip, "Saltar"})
	}
	choices = append(choices, struct {
		dec   WizardDecision
		label string
	}{DecisionCancel, "Cancelar"})

	idx := 0
	prevLines := 0

	boxW := u.width - 8
	if boxW > 78 {
		boxW = 78
	}
	if boxW < 48 {
		boxW = 48
	}

	for {
		u.clearLines(prevLines)
		p := u.p()
		rail := p.Paint("dim", "│", false)

		headTitle := " Confirmar · " + title + " "
		rem := boxW - visibleWidth(headTitle) - 3
		if rem < 2 {
			rem = 2
		}
		top := p.Paint("accent", "╭─", false) + p.Paint("text", headTitle, true) + p.Paint("dim", strings.Repeat("─", rem)+"╮", false)
		bot := p.Paint("dim", "╰"+strings.Repeat("─", boxW-2)+"╯", false)

		var btns []string
		for i, c := range choices {
			if i == idx {
				bg := "accent"
				fg := "abismo"
				switch c.dec {
				case DecisionCancel:
					bg, fg = "errBg", "error"
				case DecisionSkip:
					bg, fg = "warnBg", "warning"
				}
				btns = append(btns, p.Chip(bg, fg, "● "+c.label, true))
			} else {
				btns = append(btns, p.Chip("panel", "muted", "○ "+c.label, false))
			}
		}
		btnRow := strings.Join(btns, "   ") + "  " + p.Paint("muted", "(←/→ · Enter)", false)

		var lines []string
		lines = append(lines, rail+"  "+top)
		for _, d := range details {
			inner := padRightVisible(p.Paint("muted", d, false), boxW-4)
			lines = append(lines, fmt.Sprintf("%s  %s %s %s", rail, p.Paint("dim", "│", false), inner, p.Paint("dim", "│", false)))
		}
		lines = append(lines, fmt.Sprintf("%s  %s %s %s", rail, p.Paint("dim", "│", false), strings.Repeat(" ", boxW-4), p.Paint("dim", "│", false)))
		lines = append(lines, fmt.Sprintf("%s  %s %s %s", rail, p.Paint("dim", "│", false), padRightVisible(btnRow, boxW-4), p.Paint("dim", "│", false)))
		lines = append(lines, rail+"  "+bot)

		prevLines = u.printFrame(lines)

		key, err := u.readKey()
		if err != nil {
			return DecisionCancel, err
		}
		switch key {
		case "left", "up":
			idx = (idx - 1 + len(choices)) % len(choices)
		case "right", "down", "tab":
			idx = (idx + 1) % len(choices)
		case "enter":
			u.clearLines(prevLines)
			chosen := choices[idx]
			role := "accent"
			glyph := "✓"
			switch chosen.dec {
			case DecisionSkip:
				role, glyph = "warning", "○"
			case DecisionCancel:
				role, glyph = "error", "✗"
			}
			fmt.Fprintf(u.out, "%s  %s %s %s\n",
				p.Paint(role, glyph, true),
				p.Paint("text", title, false),
				p.Paint("dim", "·", false),
				p.Paint(role, chosen.label, true),
			)
			fmt.Fprintln(u.out, rail)
			return chosen.dec, nil
		case "esc", "ctrl+c":
			u.clearLines(prevLines)
			return DecisionCancel, ErrWizardCancelled
		}
	}
}
