package installer

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"time"
)

const (
	DoctorCatMemories  = "memories"
	DoctorCatCodeGraph = "codegraph"
	DoctorCatSkills    = "skills"
	DoctorCatHarness   = "harness"
	DoctorCatOther     = "other"

	FixIDMemDoctor            = "mem-doctor-fix"
	FixIDCodeGraphIndex       = "codegraph-index"
	FixIDSkillsBrokenSymlinks = "skills-broken-symlinks"
	FixIDSkillsSync           = "skills-sync"
	FixIDHarnessMCP           = "harness-mcp"
	FixIDHarnessTheme         = "harness-theme"
	FixIDHarnessExtensions    = "harness-extensions"
	FixIDHarnessLauncher      = "harness-launcher"
)

const (
	ColorCyan    = "\033[38;2;6;193;238m"
	ColorBrillo  = "\033[38;2;34;227;247m"
	ColorWarning = "\033[38;2;244;198;107m"
	ColorError   = "\033[38;2;255;119;127m"
	ColorMuted   = "\033[38;2;145;169;197m"
	ColorReset   = "\033[0m"
)

type CheckItem struct {
	Name     string `json:"name"`
	Status   string `json:"status"` // OK, WARN, FAIL, INFO
	Details  string `json:"details"`
	Category string `json:"category,omitempty"`
	Fixable  bool   `json:"fixable,omitempty"`
	FixID    string `json:"fix_id,omitempty"`
}

type DoctorSummary struct {
	OK      int `json:"ok"`
	Warn    int `json:"warn"`
	Fail    int `json:"fail"`
	Info    int `json:"info"`
	Fixable int `json:"fixable"`
}

type DoctorReport struct {
	Items   []CheckItem   `json:"items"`
	Summary DoctorSummary `json:"summary"`
}

func BuildDoctorReport(items []CheckItem) DoctorReport {
	var sum DoctorSummary
	for _, it := range items {
		switch it.Status {
		case "OK":
			sum.OK++
		case "WARN":
			sum.Warn++
		case "FAIL":
			sum.Fail++
		case "INFO":
			sum.Info++
		}
		if it.Fixable {
			sum.Fixable++
		}
	}
	if items == nil {
		items = []CheckItem{}
	}
	return DoctorReport{Items: items, Summary: sum}
}

// otherAgents son los agentes que gomemory integra por su cuenta (`mem install`,
// `mem setup-mcp`). pi-gomemory no los configura: solo informa.
var otherAgents = []struct{ bin, setupName string }{
	{"claude", "claude"},
	{"codex", "codex"},
	{"agy", "agy"},
	{"opencode", "opencode"},
}

func RunDoctor(opts *Options, assets ...fs.FS) []CheckItem {
	piAgentDir := opts.PiAgentDir
	var items []CheckItem
	status, details := clipboardDiagnostic(runtime.GOOS, os.Getenv("DISPLAY"), os.Getenv("WAYLAND_DISPLAY"), exec.LookPath)
	items = append(items, CheckItem{Name: "Portapapeles del sistema", Status: status, Details: details, Category: DoctorCatOther})

	if IsUninstalled(opts.HomeDir) {
		return append(items, CheckItem{
			Name:     "pi-gomemory",
			Status:   "INFO",
			Details:  "pi-gomemory no instalado (desinstalado; reinstala con pi-gomemory-setup install)",
			Category: DoctorCatHarness,
		})
	}

	// 1. Binarios, con el PATH ampliado por los directorios conocidos, como
	// el launcher (HCD-062).
	prependToolDirs(opts)
	// Los binarios salen del catálogo; un opcional ausente es WARN (HCD-076).
	for _, c := range catalogTools() {
		b := c.Name
		path, err := exec.LookPath(b)
		switch {
		case err == nil:
			items = append(items, CheckItem{Name: fmt.Sprintf("Binario %s", b), Status: "OK", Details: path, Category: DoctorCatOther})
		case c.Required:
			items = append(items, CheckItem{Name: fmt.Sprintf("Binario %s", b), Status: "FAIL", Details: "no encontrado en PATH", Category: DoctorCatOther})
		default:
			items = append(items, CheckItem{Name: fmt.Sprintf("Binario %s", b), Status: "WARN", Details: "opcional, no instalado (" + c.Manual + ")", Category: DoctorCatOther})
		}
	}

	items = append(items, memDoctorItem())

	lite := IsLiteMode(opts.HomeDir)
	items = append(items, codeGraphIndexItem(lite))
	verItem := versionDoctorItem(opts)
	verItem.Category = DoctorCatHarness
	items = append(items, verItem)

	// 2. Tema y preferencias visuales
	uiPrefs, uiPrefsErr := ReadUIPrefs(opts.HomeDir)
	if uiPrefsErr != nil {
		items = append(items, CheckItem{
			Name:     "Preferencias visuales (ui.json)",
			Status:   "WARN",
			Details:  fmt.Sprintf("ui.json ilegible o inválido (%v); corrígelo manualmente antes de reinstalar el tema", uiPrefsErr),
			Category: DoctorCatHarness,
		})
	} else {
		themeName := uiPrefs.Theme
		if themeName == "" {
			themeName = DefaultThemeName
		}
		themePath := filepath.Join(piAgentDir, "themes", themeName+".json")
		if _, err := os.Stat(themePath); err == nil {
			items = append(items, CheckItem{
				Name:     fmt.Sprintf("Tema %s en Pi", themeName),
				Status:   "OK",
				Details:  themePath,
				Category: DoctorCatHarness,
			})
		} else {
			items = append(items, CheckItem{
				Name:     fmt.Sprintf("Tema %s en Pi", themeName),
				Status:   "FAIL",
				Details:  "archivo de tema ausente",
				Category: DoctorCatHarness,
				Fixable:  true,
				FixID:    FixIDHarnessTheme,
			})
		}
	}

	// 2b. Nerd Fonts y glifos
	if foundFonts := DetectInstalledNerdFonts(); len(foundFonts) > 0 {
		items = append(items, CheckItem{
			Name:     "Nerd Fonts y glifos",
			Status:   "OK",
			Details:  fmt.Sprintf("%d Nerd Font(s) detectadas · glifos=%s", len(foundFonts), uiPrefs.GlyphStyle),
			Category: DoctorCatOther,
		})
	} else {
		items = append(items, CheckItem{
			Name:     "Nerd Fonts y glifos",
			Status:   "WARN",
			Details:  fmt.Sprintf("sin Nerd Fonts detectadas · glifos=%s (instala con `pi-gomemory-setup fonts`)", uiPrefs.GlyphStyle),
			Category: DoctorCatOther,
		})
	}

	// 3. MCPs en Pi
	ctxMCP, cancelMCP := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancelMCP()
	mcpListCmd := exec.CommandContext(ctxMCP, "pi", "mcp", "list", "--json")
	mcpListCmd.WaitDelay = time.Second
	out, err := mcpListCmd.Output()
	var listResp struct {
		Servers []struct {
			Name  string `json:"name"`
			State string `json:"state"`
		} `json:"servers"`
	}
	if err != nil || json.Unmarshal(out, &listResp) != nil {
		items = append(items, CheckItem{
			Name:     "MCP en Pi",
			Status:   "WARN",
			Details:  "no se pudo consultar `pi mcp list`",
			Category: DoctorCatHarness,
			Fixable:  true,
			FixID:    FixIDHarnessMCP,
		})
	} else {
		states := make(map[string]string)
		for _, s := range listResp.Servers {
			states[s.Name] = s.State
		}
		requiredMCP := []string{"gomemory", "codegraph"}
		if lite {
			requiredMCP = []string{"gomemory"}
		}
		for _, req := range requiredMCP {
			st, found := states[req]
			if found && st == "connected" {
				items = append(items, CheckItem{
					Name:     fmt.Sprintf("MCP %s", req),
					Status:   "OK",
					Details:  "conectado",
					Category: DoctorCatHarness,
				})
			} else if found {
				items = append(items, CheckItem{
					Name:     fmt.Sprintf("MCP %s", req),
					Status:   "WARN",
					Details:  fmt.Sprintf("estado: %s", st),
					Category: DoctorCatHarness,
					Fixable:  true,
					FixID:    FixIDHarnessMCP,
				})
			} else {
				items = append(items, CheckItem{
					Name:     fmt.Sprintf("MCP %s", req),
					Status:   "FAIL",
					Details:  "no registrado en Pi",
					Category: DoctorCatHarness,
					Fixable:  true,
					FixID:    FixIDHarnessMCP,
				})
			}
		}
		if lite {
			items = append(items, CheckItem{
				Name:     "MCP codegraph",
				Status:   "INFO",
				Details:  "desactivado por modo lite",
				Category: DoctorCatHarness,
			})
		}
	}

	// 3b. Exposición de tools: codemode parcial y tools duplicadas (HCD-070).
	for _, it := range exposureDoctorItems(piAgentDir) {
		it.Category = DoctorCatHarness
		items = append(items, it)
	}

	// 4. Ajustes de Pi. pi-antigravity ya no se distribuye (HCD-085): si sigue
	// registrado, se avisa para que la persona lo retire.
	settingsPath := filepath.Join(piAgentDir, "settings.json")
	if data, err := os.ReadFile(settingsPath); err == nil {
		var s map[string]any
		_ = json.Unmarshal(data, &s)
		pkgs, _ := s["packages"].([]any)
		for _, p := range pkgs {
			if str, ok := p.(string); ok && npmPackageName(mustJSON(str)) == "pi-antigravity" {
				items = append(items, CheckItem{
					Name:    "Plugin pi-antigravity (Google)",
					Status:  "WARN",
					Details: str + " sigue en settings.json; pi-gomemory ya no lo usa (riesgo de bloqueo de la cuenta): pi remove " + str,
				})
				break
			}
		}
		if hidden, ok := s["hideThinkingBlock"].(bool); ok && hidden {
			items = append(items, CheckItem{
				Name:    "Thinking colapsado (Ctrl+T)",
				Status:  "OK",
				Details: "hideThinkingBlock activo en settings.json",
			})
		} else {
			items = append(items, CheckItem{
				Name:    "Thinking colapsado (Ctrl+T)",
				Status:  "INFO",
				Details: "bloques de razonamiento expandidos (pulsa Ctrl+T o fija hideThinkingBlock: true)",
			})
		}
	}

	// 5. Plugin pi-cc-extensions (retirado en HCD-097 Q3)
	if data, err := os.ReadFile(settingsPath); err == nil {
		var s map[string]any
		_ = json.Unmarshal(data, &s)
		pkgs, _ := s["packages"].([]any)
		for _, p := range pkgs {
			if str, ok := p.(string); ok && npmPackageName(mustJSON(str)) == "pi-cc-extensions" {
				items = append(items, CheckItem{
					Name:    "Plugin pi-cc-extensions",
					Status:  "WARN",
					Details: str + " sigue en settings.json; pi-gomemory ya usa su pie propio: pi remove " + str,
				})
				break
			}
		}
	}

	// 5b. Banner gomemory: avisa si un pi-cc-extensions.json manual dejó showStartupHeader=true.
	banner := CheckItem{Name: "Banner gomemory", Status: "OK", Details: "cabecera gomemory activa"}
	if cc, err := readJSONObject(filepath.Join(piAgentDir, "pi-cc-extensions.json")); err == nil {
		var show bool
		if raw, ok := cc["showStartupHeader"]; ok && json.Unmarshal(raw, &show) == nil && show {
			banner.Status = "WARN"
			// HCD-103: desde HCD-097 install no toca este archivo si el paquete lo instaló la persona.
			banner.Details = "showStartupHeader=true en pi-cc-extensions.json tapa el banner; ponlo en false o retira el paquete con pi remove"
		}
	}
	items = append(items, banner)

	// 6. Repositorio central de skills (~/.pi-gomemory/skills)
	repo, repoErr := InspectSkillRepo(piAgentDir, opts.HomeDir)
	switch {
	case repoErr != nil:
		items = append(items, CheckItem{Name: "Skills gomemory en Pi", Status: "FAIL", Details: repoErr.Error(), Category: DoctorCatSkills, Fixable: true, FixID: FixIDSkillsSync})
	case repo.Embedded >= 20 && repo.Registered:
		items = append(items, CheckItem{
			Name:     "Skills gomemory en Pi",
			Status:   "OK",
			Details:  fmt.Sprintf("%d skills cargadas", repo.Total),
			Category: DoctorCatSkills,
		})
	case repo.Total > 0:
		details := fmt.Sprintf("%d skills encontradas (se esperan 21 de gomemory)", repo.Embedded)
		if !repo.Registered {
			details = SkillRepoSetting + " no está registrado en settings.json"
		}
		items = append(items, CheckItem{Name: "Skills gomemory en Pi", Status: "WARN", Details: details, Category: DoctorCatSkills, Fixable: true, FixID: FixIDSkillsSync})
	default:
		items = append(items, CheckItem{
			Name:     "Skills gomemory en Pi",
			Status:   "FAIL",
			Details:  "no se encontraron skills instaladas",
			Category: DoctorCatSkills,
			Fixable:  true,
			FixID:    FixIDSkillsSync,
		})
	}
	items = append(items, brokenSkillSymlinksItem(opts.HomeDir))
	driftItem := skillDriftItem(opts.HomeDir, assets...)
	driftItem.Category = DoctorCatSkills
	// HCD-136 S-02: solo es remediable automáticamente cuando hay deriva sin editar localmente.
	if driftItem.Status == "WARN" && strings.Contains(driftItem.Details, "skills-sync") && !strings.HasPrefix(driftItem.Details, "editadas localmente") {
		driftItem.Fixable = true
		driftItem.FixID = FixIDSkillsSync
	}
	items = append(items, driftItem)
	if len(assets) > 0 {
		srcItem := skillSourcesItem(assets[0], opts.HomeDir, installedMemSkillVersion())
		srcItem.Category = DoctorCatSkills
		items = append(items, srcItem)
	}
	extSkillItem := externalSkillsItem(opts.HomeDir)
	extSkillItem.Category = DoctorCatSkills
	items = append(items, extSkillItem)
	items = append(items, CheckItem{
		Name:     "Repositorio de skills",
		Status:   "INFO",
		Details:  fmt.Sprintf("%s · %d de gomemory, %d del anfitrión, %d colisiones resueltas", SkillRepoSetting, repo.Embedded, repo.Linked, repo.Collisions),
		Category: DoctorCatSkills,
	})

	// 6. Extensión TUI Status Bar
	extPath := filepath.Join(piAgentDir, "extensions", "gomemory-status.ts")
	if _, err := os.Stat(extPath); err == nil {
		items = append(items, CheckItem{
			Name:     "TUI Status Bar & Tokens",
			Status:   "OK",
			Details:  "extensión gomemory-status activa",
			Category: DoctorCatHarness,
		})
	} else {
		items = append(items, CheckItem{
			Name:     "TUI Status Bar & Tokens",
			Status:   "WARN",
			Details:  "extensión no instalada",
			Category: DoctorCatHarness,
			Fixable:  true,
			FixID:    FixIDHarnessExtensions,
		})
	}

	// 7. Harness launcher
	launcherPath := filepath.Join(opts.LocalBinDir, "pi-gomemory")
	if info, err := os.Stat(launcherPath); err == nil && info.Mode()&0111 != 0 {
		items = append(items, CheckItem{
			Name:     "Launcher Herdr (pi-gomemory)",
			Status:   "OK",
			Details:  launcherPath,
			Category: DoctorCatHarness,
		})
	} else {
		items = append(items, CheckItem{
			Name:     "Launcher Herdr (pi-gomemory)",
			Status:   "WARN",
			Details:  "no instalado en " + launcherPath,
			Category: DoctorCatHarness,
			Fixable:  true,
			FixID:    FixIDHarnessLauncher,
		})
	}

	// 8. Otros agentes detectados: los integra gomemory, no este instalador
	for _, a := range otherAgents {
		if _, err := exec.LookPath(a.bin); err != nil {
			continue
		}
		items = append(items, CheckItem{
			Name:     fmt.Sprintf("Agente %s (vía gomemory)", a.bin),
			Status:   "INFO",
			Details:  otherAgentDetails(opts.HomeDir, a.bin, a.setupName),
			Category: DoctorCatOther,
		})
	}

	// 9. Paquetes fijados frente a npm, desde la caché y sin red (HCD-039). Van
	// al final para no mover las comprobaciones anteriores.
	for _, it := range pinsDoctorItems(DefaultDepsCachePath(piAgentDir)) {
		it.Category = DoctorCatOther
		items = append(items, it)
	}

	// 10. Protocolo heredado en AGENTS.md (HCD-045): solo avisa si sigue ahí.
	if item := legacyAgentsItem(piAgentDir); item != nil {
		item.Category = DoctorCatHarness
		items = append(items, *item)
	}

	// Normalizar categoría por defecto en hallazgos auxiliares.
	for i := range items {
		if items[i].Category == "" {
			items[i].Category = DoctorCatOther
		}
	}

	return items
}

// maxDoctorCmdOutputBytes acota la salida retenida de comandos externos en doctor/doctor --fix (64 KiB).
const maxDoctorCmdOutputBytes = 64 << 10

// runMemDoctorJSON ejecuta `mem doctor --json` con timeout y límite de salida acotado (inyectable en tests).
var runMemDoctorJSON = func() ([]byte, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "mem", "doctor", "--json")
	cmd.WaitDelay = time.Second
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return nil, err
	}
	if err := cmd.Start(); err != nil {
		return nil, err
	}
	out, readErr := io.ReadAll(io.LimitReader(stdout, maxDoctorCmdOutputBytes+1))
	_, _ = io.Copy(io.Discard, stdout)
	waitErr := cmd.Wait()
	if readErr != nil {
		return nil, readErr
	}
	if len(out) > maxDoctorCmdOutputBytes {
		return nil, fmt.Errorf("salida de mem doctor --json excede %d bytes", maxDoctorCmdOutputBytes)
	}
	return out, waitErr
}

func memDoctorItem() CheckItem {
	item := CheckItem{Name: "Memorias gomemory", Status: "WARN", Category: DoctorCatMemories}
	out, err := runMemDoctorJSON()
	if errors.Is(err, exec.ErrNotFound) {
		item.Details = "mem no está en PATH; instala con /update"
		return item
	}
	if err != nil && len(out) == 0 {
		item.Details = "no se pudo consultar `mem doctor --json`"
		return item
	}
	var parsed struct {
		Version     string `json:"version"`
		Problems    int    `json:"problems"`
		SearchIndex struct {
			Divergent int `json:"divergent"`
		} `json:"search_index"`
	}
	if json.Unmarshal(out, &parsed) != nil {
		item.Details = "salida inesperada de `mem doctor --json`"
		return item
	}
	if parsed.Problems > 0 || parsed.SearchIndex.Divergent > 0 {
		if parsed.Problems > 0 {
			item.Status = "FAIL"
		}
		parts := []string{}
		if parsed.Problems > 0 {
			parts = append(parts, fmt.Sprintf("%d problema(s) en gomemory", parsed.Problems))
		}
		if parsed.SearchIndex.Divergent > 0 {
			parts = append(parts, fmt.Sprintf("%d divergencia(s) en índice de búsqueda", parsed.SearchIndex.Divergent))
		}
		item.Details = strings.Join(parts, " · ") + " (remediable con `mem doctor --fix --yes`)"
		item.Fixable = true
		item.FixID = FixIDMemDoctor
		return item
	}
	if err != nil {
		item.Details = fmt.Sprintf("mem doctor --json devolvió error (%v)", err)
		return item
	}
	item.Status = "OK"
	if parsed.Version != "" {
		item.Details = fmt.Sprintf("gomemory %s sin problemas", parsed.Version)
	} else {
		item.Details = "gomemory sin problemas"
	}
	return item
}

func findBrokenSkillSymlinks(homeDir string) []string {
	repoDir := SkillRepoDir(homeDir)
	entries, err := os.ReadDir(repoDir)
	if err != nil {
		return nil
	}
	var broken []string
	for _, e := range entries {
		full := filepath.Join(repoDir, e.Name())
		linfo, err := os.Lstat(full)
		if err != nil || linfo.Mode()&os.ModeSymlink == 0 {
			continue
		}
		if _, err := os.Stat(full); err != nil {
			broken = append(broken, e.Name())
		}
	}
	sort.Strings(broken)
	return broken
}

func brokenSkillSymlinksItem(homeDir string) CheckItem {
	item := CheckItem{Name: "Symlinks de skills", Status: "OK", Category: DoctorCatSkills}
	broken := findBrokenSkillSymlinks(homeDir)
	if len(broken) > 0 {
		item.Status = "WARN"
		item.Details = fmt.Sprintf("symlinks rotos en %s: %s", SkillRepoSetting, strings.Join(broken, ", "))
		item.Fixable = true
		item.FixID = FixIDSkillsBrokenSymlinks
		return item
	}
	item.Details = "sin enlaces simbólicos rotos en " + SkillRepoSetting
	return item
}

// codeGraphIndexItem consulta el proyecto del cwd sin crear ni actualizar el índice.
// La salida exitosa de --strict valida el estado del índice, no cada ruta de llamadas.
func codeGraphIndexItem(lite bool) CheckItem {
	item := CheckItem{Name: "Índice CodeGraph", Status: "INFO", Category: DoctorCatCodeGraph}
	if lite {
		item.Details = "omitido por modo lite"
		return item
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "codegraph", "status", "--strict", "--json")
	cmd.WaitDelay = time.Second
	out, err := cmd.Output()
	item.Status = "WARN"
	item.Details = "no se pudo verificar el índice; comprueba que `codegraph status --strict --json` funcione en este directorio"
	if errors.Is(err, exec.ErrNotFound) {
		item.Details = "no se pudo verificar el índice: codegraph no está en PATH"
		return item
	}
	if ctx.Err() != nil {
		item.Details = "no se pudo verificar el índice: CodeGraph superó el tiempo de espera"
		return item
	}
	if err != nil {
		var exit *exec.ExitError
		if !errors.As(err, &exit) || exit.ExitCode() != 1 {
			return item
		}
	}

	var status struct {
		Initialized *bool `json:"initialized"`
	}
	if json.Unmarshal(out, &status) != nil || status.Initialized == nil {
		return item
	}
	switch {
	case !*status.Initialized:
		item.Details = "índice no inicializado; ejecuta `codegraph index` desde el proyecto para crearlo"
		item.Fixable = true
		item.FixID = FixIDCodeGraphIndex
	case err != nil:
		item.Details = "índice desfasado o incompleto; ejecuta `codegraph index` desde el proyecto y vuelve a comprobarlo"
		item.Fixable = true
		item.FixID = FixIDCodeGraphIndex
	default:
		item.Status = "OK"
		item.Details = "índice al día según CodeGraph (--strict)"
	}
	return item
}

func PrintDoctorTo(items []CheckItem, out io.Writer) {
	fmt.Fprintf(out, "\n%s╔════════════════════════════════════════════════════════════════════╗%s\n", ColorCyan, ColorReset)
	fmt.Fprintf(out, "%s║           DIAGNÓSTICO DEL HARNESS PI-GOMEMORY                      ║%s\n", ColorBrillo, ColorReset)
	fmt.Fprintf(out, "%s╚════════════════════════════════════════════════════════════════════╝%s\n\n", ColorCyan, ColorReset)

	for _, item := range items {
		var symbol, color string
		switch item.Status {
		case "OK":
			symbol = "✓"
			color = ColorBrillo
		case "WARN":
			symbol = "⚠"
			color = ColorWarning
		case "INFO":
			symbol = "→"
			color = ColorMuted
		default:
			symbol = "✗"
			color = ColorError
		}
		fmt.Fprintf(out, "  %s%s%s %-32s %s%s%s\n", color, symbol, ColorReset, item.Name, ColorMuted, item.Details, ColorReset)
	}
	fmt.Fprintln(out)
}

func PrintDoctor(items []CheckItem) {
	PrintDoctorTo(items, os.Stdout)
}
