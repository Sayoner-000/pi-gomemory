package installer

import (
	"fmt"
	"io"
	"os/exec"
	"strings"
)

// InstallPlan agrupa todas las decisiones recopiladas por el asistente visual
// (o por flags/preferencias en modo no interactivo) para ejecutar install/update.
type InstallPlan struct {
	Theme           string
	GlyphStyle      GlyphStyle
	InstallFonts    bool
	Tools           map[string]bool
	LiteMode        bool
	CodemodeEnabled bool
	FromUpdate      bool
}

// DefaultInstallPlan construye el plan inicial leyendo las preferencias guardadas
// en ~/.pi-gomemory/ (ui.json, lite.json, codemode.json) para precargar el asistente
// o aplicar en modo --yes.
func DefaultInstallPlan(opts *Options) (InstallPlan, error) {
	uiPrefs, err := ReadUIPrefs(opts.HomeDir)
	if err != nil {
		return InstallPlan{}, err
	}
	liteSt, err := readLiteState(opts.HomeDir)
	if err != nil {
		return InstallPlan{}, err
	}
	cmState, err := readCodemodeState(opts.HomeDir)
	if err != nil {
		return InstallPlan{}, err
	}
	cmStatus, err := GetCodemodeStatus(opts.PiAgentDir)
	if err != nil {
		return InstallPlan{}, err
	}
	// Por defecto en pi-gomemory, codemode híbrido está activo salvo preferencia "off" explícita.
	codemodeOn := true
	if cmState.Preference == "off" {
		codemodeOn = false
	} else if cmState.Preference == "" && cmStatus.Partial {
		codemodeOn = cmStatus.SettingsEnabled || cmStatus.MCPEnabled
	}

	tools := map[string]bool{}
	for _, t := range catalogTools() {
		tools[t.Name] = !liteSt.Enabled || t.Required
	}

	return InstallPlan{
		Theme:           uiPrefs.Theme,
		GlyphStyle:      uiPrefs.GlyphStyle,
		InstallFonts:    uiPrefs.InstallFonts,
		Tools:           tools,
		LiteMode:        liteSt.Enabled,
		CodemodeEnabled: codemodeOn,
	}, nil
}

func (u *ttyUI) printWizardBanner(opts *Options, fromUpdate bool) {
	p := u.p()
	subtitle := "Instalación guiada: temas, Nerd Fonts, componentes y MCPs para Pi"
	if fromUpdate {
		subtitle = "Actualización guiada: revisa tus preferencias de tema, fuentes, componentes y MCPs"
	}
	fmt.Fprintln(u.out)
	fmt.Fprintf(u.out, "  %s  %s %s\n",
		p.Chip("accent", "abismo", "mem", true),
		p.Paint("text", "pi-gomemory", true),
		p.Paint("muted", Version, false),
	)
	fmt.Fprintf(u.out, "  %s\n\n", p.Paint("muted", subtitle, false))

	rail := p.Paint("dim", "│", false)
	fmt.Fprintf(u.out, "%s  %s\n", p.Paint("accent", "┌", false), p.Paint("text", "Entorno detectado", true))

	prependToolDirs(opts)
	statusLine := func(ok bool, label, detail string) {
		mark := p.Paint("accent", "✓", true)
		if !ok {
			mark = p.Paint("warning", "○", true)
		}
		fmt.Fprintf(u.out, "%s  %s %-13s %s\n", rail, mark, p.Paint("text", label, false), p.Paint("muted", detail, false))
	}

	for _, t := range catalogTools() {
		if path, err := exec.LookPath(t.Name); err == nil {
			statusLine(true, t.Name, path)
		} else if t.Required {
			statusLine(false, t.Name, "no encontrado en PATH (se instalará)")
		} else {
			statusLine(false, t.Name, "opcional, no instalado")
		}
	}

	foundFonts := DetectInstalledNerdFonts()
	if len(foundFonts) > 0 {
		statusLine(true, "Nerd Fonts", fmt.Sprintf("%d detectada(s) en el sistema", len(foundFonts)))
	} else {
		statusLine(false, "Nerd Fonts", "no detectadas (4 fuentes embebidas disponibles)")
	}
	fmt.Fprintln(u.out, rail)
}

func selectPalette(ui *ttyUI, currentTheme string, glyphStyle GlyphStyle) (string, error) {
	presets := PalettePresets()
	palOpts := make([]WizardOption, 0, len(presets))
	palInit := 0
	for i, pr := range presets {
		if pr.Name == currentTheme {
			palInit = i
		}
		palOpts = append(palOpts, WizardOption{
			Value:       pr.Name,
			Label:       pr.Label,
			Description: pr.Description,
			Swatches:    []string{pr.Palette.Accent, pr.Palette.Lila, pr.Palette.Warning},
		})
	}
	return ui.Select("Paleta y tema de Pi", palOpts, palInit, func(val string) []string {
		return RenderPiPreview(val, glyphStyle, ui.color)
	})
}

// RunThemePicker abre un selector interactivo de paletas con vista previa en vivo
// (idéntico al paso de tema del asistente guiado) para `pi-gomemory-setup theme`.
func RunThemePicker(opts *Options, in io.Reader, out io.Writer) (string, error) {
	prefs, _ := ReadUIPrefs(opts.HomeDir)
	current := prefs.Theme
	if current == "" || !ValidPalette(current) {
		current = DefaultThemeName
	}
	glyphStyle := prefs.GlyphStyle
	if !ValidGlyphStyle(string(glyphStyle)) {
		glyphStyle = GlyphAuto
	}

	ui := newTTYUI(in, out, current)
	p := ui.p()
	fmt.Fprintln(ui.out)
	fmt.Fprintf(ui.out, "  %s  %s %s\n",
		p.Chip("accent", "abismo", "mem", true),
		p.Paint("text", "pi-gomemory", true),
		p.Paint("muted", Version, false),
	)
	fmt.Fprintf(ui.out, "  %s\n\n", p.Paint("muted", "Selector interactivo de paleta y tema para Pi", false))

	return selectPalette(ui, current, glyphStyle)
}

// RunWizard ejecuta el asistente visual interactivo de pi-gomemory y devuelve
// el InstallPlan elegido por la persona (o ErrWizardCancelled si cancela).
func RunWizard(opts *Options, base InstallPlan, in io.Reader, out io.Writer) (InstallPlan, error) {
	plan := base
	if plan.Theme == "" || !ValidPalette(plan.Theme) {
		plan.Theme = DefaultThemeName
	}
	if !ValidGlyphStyle(string(plan.GlyphStyle)) {
		plan.GlyphStyle = GlyphAuto
	}

	ui := newTTYUI(in, out, plan.Theme)
	ui.printWizardBanner(opts, plan.FromUpdate)

	// 1. Paleta / Tema de Pi
	chosenTheme, err := selectPalette(ui, plan.Theme, plan.GlyphStyle)
	if err != nil {
		return InstallPlan{}, err
	}
	plan.Theme = chosenTheme
	if resolved, err := ResolvePalette(plan.Theme); err == nil {
		ui.pal = resolved
	}

	// 2. Estilo de glifos en las extensiones de Pi
	glyphOpts := []WizardOption{
		{Value: string(GlyphAuto), Label: "auto", Description: "usa Nerd Font si están instaladas; si no, Unicode (recomendado)"},
		{Value: string(GlyphNerd), Label: "nerd", Description: "siempre iconos Nerd Font (powerline, rama git, chips, carpetas)"},
		{Value: string(GlyphUnicode), Label: "unicode", Description: "solo glifos Unicode clásicos sin requerir Nerd Font"},
	}
	glyphInit := 0
	for i, o := range glyphOpts {
		if o.Value == string(plan.GlyphStyle) {
			glyphInit = i
		}
	}
	chosenGlyph, err := ui.Select("Estilo de glifos en Pi", glyphOpts, glyphInit, func(val string) []string {
		return RenderPiPreview(plan.Theme, GlyphStyle(val), ui.color)
	})
	if err != nil {
		return InstallPlan{}, err
	}
	plan.GlyphStyle = GlyphStyle(chosenGlyph)

	// 3. Componentes del meta-harness
	tools := catalogTools()
	toolOpts := make([]WizardOption, 0, len(tools))
	toolSel := map[string]bool{}
	for _, t := range tools {
		desc := "opcional"
		if path, err := exec.LookPath(t.Name); err == nil {
			desc = "instalado (" + path + ")"
		} else if t.Required {
			desc = "se instalará desde canal oficial"
		} else {
			desc = "no instalado · opcional"
		}
		toolOpts = append(toolOpts, WizardOption{
			Value:       t.Name,
			Label:       t.Name,
			Description: desc,
			Locked:      t.Required,
		})
		if plan.Tools != nil {
			toolSel[t.Name] = plan.Tools[t.Name] || t.Required
		} else {
			toolSel[t.Name] = !plan.LiteMode || t.Required
		}
	}
	chosenTools, err := ui.MultiSelect("Componentes del meta-harness", toolOpts, toolSel)
	if err != nil {
		return InstallPlan{}, err
	}
	plan.Tools = chosenTools

	// 4. Servidores MCP en Pi
	mcpOpts := []WizardOption{
		{Value: "gomemory", Label: "gomemory", Description: "mem mcp (memoria persistente, HCD y revisiones)", Locked: true},
		{Value: "codegraph", Label: "codegraph", Description: "codegraph serve --mcp (grafo AST; desmarcar activa modo lite)"},
	}
	mcpSel, err := ui.MultiSelect("Servidores MCP en ~/.pi/agent/mcp.json", mcpOpts, map[string]bool{
		"gomemory":  true,
		"codegraph": !plan.LiteMode,
	})
	if err != nil {
		return InstallPlan{}, err
	}
	plan.LiteMode = !mcpSel["codegraph"]

	// 5. Exposición MCP (codemode híbrido vs directo)
	cmOpts := []WizardOption{
		{Value: "on", Label: "codemode", Description: "híbrido: protocolo directo + sandbox QuickJS para salidas grandes (defecto)"},
		{Value: "off", Label: "direct", Description: "clásico: todas las herramientas MCP expuestas directamente"},
	}
	cmInit := 0
	if !plan.CodemodeEnabled {
		cmInit = 1
	}
	chosenCM, err := ui.Select("Modo de exposición MCP", cmOpts, cmInit, nil)
	if err != nil {
		return InstallPlan{}, err
	}
	plan.CodemodeEnabled = chosenCM == "on"

	// 6. Nerd Fonts embebidas
	fontDir := UserFontDir()
	fontDetails := []string{
		"Fuentes: JetBrainsMono, FiraCode, MesloLGS y Symbols Nerd Font (embebidas)",
		"Destino: " + fontDir,
		"No sobrescribe fuentes ya presentes; reversible con `pi-gomemory-setup uninstall`",
	}
	decFonts, err := ui.ConfirmBox("Instalar Nerd Fonts", fontDetails, true)
	if err != nil || decFonts == DecisionCancel {
		return InstallPlan{}, ErrWizardCancelled
	}
	plan.InstallFonts = decFonts == DecisionApply

	// 7. Confirmación final
	var enabledTools []string
	for _, t := range tools {
		if plan.Tools[t.Name] {
			enabledTools = append(enabledTools, t.Name)
		}
	}
	mcpSummary := "gomemory, codegraph"
	if plan.LiteMode {
		mcpSummary = "gomemory (modo lite)"
	}
	cmSummary := "híbrido (codemode on)"
	if !plan.CodemodeEnabled {
		cmSummary = "directo (codemode off)"
	}
	fontsSummary := "instalar 4 Nerd Fonts embebidas"
	if !plan.InstallFonts {
		fontsSummary = "omitir instalación de fuentes"
	}

	decFinal, err := ui.ConfirmBox("Resumen de instalación", []string{
		fmt.Sprintf("Tema Pi:      %s · Glifos: %s", plan.Theme, plan.GlyphStyle),
		fmt.Sprintf("Componentes:  %s", strings.Join(enabledTools, ", ")),
		fmt.Sprintf("MCPs:         %s · Exposición: %s", mcpSummary, cmSummary),
		fmt.Sprintf("Nerd Fonts:   %s", fontsSummary),
	}, false)
	if err != nil || decFinal != DecisionApply {
		return InstallPlan{}, ErrWizardCancelled
	}

	return plan, nil
}
