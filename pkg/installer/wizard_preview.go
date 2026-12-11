package installer

import (
	"fmt"
	"strings"
)

// RenderPiPreview genera una vista previa compacta de 3 líneas simulando
// la interfaz de Pi con gomemory (barra de estado, HCD, rama git y MCPs)
// usando la paleta y el estilo de glifos elegidos.
func RenderPiPreview(themeName string, glyphStyle GlyphStyle, color bool) []string {
	pal, err := ResolvePalette(themeName)
	if err != nil {
		pal, _ = ResolvePalette(DefaultThemeName)
	}
	p := ttyPainter{pal: pal, color: color}

	useNerd := glyphStyle == GlyphNerd || (glyphStyle == GlyphAuto && len(DetectInstalledNerdFonts()) > 0)

	var brand, branchGlyph, hcdGlyph, mcpGlyph, okGlyph string
	if useNerd {
		brand = p.PowerlineChip("accent", "abismo", "\uF0E7 mem", true)
		branchGlyph = "\uE0A0 "
		hcdGlyph = "\uF02C "
		mcpGlyph = "\uF1E6 "
		okGlyph = "\uF00C"
	} else {
		brand = p.Chip("accent", "abismo", "◆ mem", true)
		branchGlyph = ""
		hcdGlyph = "◆ "
		mcpGlyph = "● "
		okGlyph = "✓"
	}

	sep := p.Paint("dim", " │ ", false)
	bar := p.Paint("accent", "━━━━━━", false) + p.Paint("dim", "────", false)

	line1 := fmt.Sprintf("%s  %s %s %s%s%s%s",
		brand,
		bar,
		p.Paint("cian", "42%", false),
		sep,
		p.Chip("lilaBg", "lila", hcdGlyph+"HCD-096 · implement", false),
		sep,
		p.Paint("text", "pi-gomemory", true)+" "+p.Paint("muted", "("+branchGlyph+"main)", false),
	)

	line2 := fmt.Sprintf("  %s %s%s%s%s%s",
		p.Paint("accent", okGlyph, true),
		p.Paint("muted", "mcp:", false),
		" "+p.Chip("panel", "accent", mcpGlyph+"gomemory", false),
		" "+p.Chip("panel", "cian", mcpGlyph+"codegraph", false),
		sep,
		p.Paint("warning", "cuota 84%", false)+" "+p.Paint("muted", "· codemode híbrido", false),
	)

	line3 := fmt.Sprintf("  %s %s",
		p.Paint("dim", strings.Repeat("─", 56), false),
		p.Paint("muted", fmt.Sprintf("tema=%s · glifos=%s", themeName, glyphStyle), false),
	)

	return []string{line1, line2, line3}
}
