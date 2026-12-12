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

	brandGlyph, hcdGlyph, folderGlyph, branchGlyph := "◆", "◆", "", ""
	if useNerd {
		brandGlyph, hcdGlyph, folderGlyph, branchGlyph = "\uF0E7", "\uF02C", "\uF07B ", "\uE0A0 "
	}
	// Match the real Pi theme roles: accent, customMessageBg and selectedBg.
	hcdBg, planBg := pal.LilaBg, pal.PanelHi
	if themeName == "" || themeName == DefaultThemeName {
		hcdBg, planBg = "#161540", "#132e4c" // special colors of the embedded gomemory theme
	}
	chip := func(bg, fg, text string) string {
		if ContrastRatio(fg, bg) < 4.5 {
			fg = "#000000"
			if ContrastRatio(fg, bg) < 4.5 {
				fg = "#ffffff"
			}
		}
		cp := ttyPainter{pal: Palette{Panel: bg, Text: fg}, color: color}
		if !color {
			return text
		}
		if useNerd {
			return cp.PowerlineChip("panel", "text", text, true)
		}
		return cp.Chip("panel", "text", text, true)
	}
	sep := p.Paint("dim", " │ ", false)
	dot := p.Paint("dim", " · ", false)
	bar := p.Paint("accent", "━━━━", false) + p.Paint("dim", "──────", false)
	line1 := chip(pal.Accent, pal.Text, brandGlyph+" mem") + "  " + bar + " " +
		p.Paint("accent", "42%", true) + " " + p.Paint("muted", "(84.0k/200.0k)", false) + sep +
		p.Paint("muted", "↑12k ↓1k", false) + "  " + chip(hcdBg, pal.Lila, hcdGlyph+" HCD-096 implement") + dot +
		p.Paint("muted", "modelo", false)
	line2 := p.Paint("accent", folderGlyph+"pi-gomemory", false) + dot + p.Paint("muted", branchGlyph+"main", false) + sep +
		p.Paint("muted", "MCP 2", false) + "  " + p.Paint("muted", Version, false) + dot + chip(planBg, pal.Text, "◆ PLAN ON")

	line3 := fmt.Sprintf("  %s %s",
		p.Paint("dim", strings.Repeat("─", 56), false),
		p.Paint("muted", fmt.Sprintf("tema=%s · glifos=%s", themeName, glyphStyle), false),
	)

	return []string{line1, line2, line3}
}
