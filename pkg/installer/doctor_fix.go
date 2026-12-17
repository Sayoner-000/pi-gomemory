package installer

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

const (
	DoctorPostNone      = "none"
	DoctorPostReload    = "reload"
	DoctorPostRestartPi = "restart_pi"
)

type DoctorFixAction struct {
	ID       string `json:"id"`
	Category string `json:"category"`
	Status   string `json:"status"` // fixed, failed, skipped
	Detail   string `json:"detail"`
}

type DoctorFixReport struct {
	Before     DoctorReport      `json:"before"`
	Actions    []DoctorFixAction `json:"actions"`
	After      DoctorReport      `json:"after"`
	PostAction string            `json:"post_action"` // restart_pi, reload, none
}

// readTailLimited lee un flujo en bloques acotados con io.LimitReader y conserva
// como máximo los últimos maxBytes bytes en memoria (sin acumular salidas enormes).
func readTailLimited(r io.Reader, maxBytes int64) ([]byte, bool, error) {
	if maxBytes <= 0 {
		return nil, false, nil
	}
	var tail []byte
	truncated := false
	for {
		chunk, err := io.ReadAll(io.LimitReader(r, maxBytes))
		if len(chunk) > 0 {
			if int64(len(tail))+int64(len(chunk)) > maxBytes {
				truncated = true
				if int64(len(chunk)) >= maxBytes {
					tail = append(tail[:0], chunk[int64(len(chunk))-maxBytes:]...)
				} else {
					keep := maxBytes - int64(len(chunk))
					tail = append(tail[int64(len(tail))-keep:], chunk...)
				}
			} else {
				tail = append(tail, chunk...)
			}
		}
		if err != nil {
			return tail, truncated, err
		}
		if int64(len(chunk)) < maxBytes {
			break
		}
	}
	return tail, truncated, nil
}

func runCombinedOutputTailLimited(cmd *exec.Cmd, maxBytes int64) (string, error) {
	pr, pw, err := os.Pipe()
	if err != nil {
		return "", err
	}
	cmd.Stdout = pw
	cmd.Stderr = pw
	if err := cmd.Start(); err != nil {
		_ = pr.Close()
		_ = pw.Close()
		return "", err
	}
	_ = pw.Close()
	out, _, readErr := readTailLimited(pr, maxBytes)
	_ = pr.Close()
	waitErr := cmd.Wait()
	if waitErr != nil {
		return strings.TrimSpace(string(out)), waitErr
	}
	if readErr != nil {
		return strings.TrimSpace(string(out)), readErr
	}
	return strings.TrimSpace(string(out)), nil
}

var (
	runMemDoctorFix = func() (string, error) {
		ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
		defer cancel()
		cmd := exec.CommandContext(ctx, "mem", "doctor", "--fix", "--yes")
		cmd.WaitDelay = 2 * time.Second
		return runCombinedOutputTailLimited(cmd, maxDoctorCmdOutputBytes)
	}

	runCodeGraphIndex = func() (string, error) {
		ctx, cancel := context.WithTimeout(context.Background(), 120*time.Second)
		defer cancel()
		cmd := exec.CommandContext(ctx, "codegraph", "index")
		cmd.WaitDelay = 2 * time.Second
		return runCombinedOutputTailLimited(cmd, maxDoctorCmdOutputBytes)
	}

	runDoctorCheck = func(opts *Options, assets ...fs.FS) []CheckItem {
		return RunDoctor(opts, assets...)
	}
)

var validDoctorFixCategories = map[string]bool{
	DoctorCatMemories:  true,
	DoctorCatCodeGraph: true,
	DoctorCatSkills:    true,
	DoctorCatHarness:   true,
}

func ValidDoctorFixCategory(cat string) bool {
	return validDoctorFixCategories[strings.ToLower(strings.TrimSpace(cat))]
}

func RunDoctorFix(opts *Options, onlyCategories []string, assets ...fs.FS) DoctorFixReport {
	beforeItems := runDoctorCheck(opts, assets...)
	before := BuildDoctorReport(beforeItems)

	allowed := make(map[string]bool)
	for _, c := range onlyCategories {
		n := strings.ToLower(strings.TrimSpace(c))
		if n == "" || !ValidDoctorFixCategory(n) {
			return DoctorFixReport{
				Before:     before,
				Actions:    []DoctorFixAction{},
				After:      before,
				PostAction: DoctorPostNone,
			}
		}
		allowed[n] = true
	}

	planned := make(map[string]bool)
	for _, it := range beforeItems {
		if !it.Fixable || it.FixID == "" {
			continue
		}
		if len(allowed) > 0 && !allowed[it.Category] {
			continue
		}
		planned[it.FixID] = true
	}

	order := []struct {
		id  string
		cat string
	}{
		{FixIDMemDoctor, DoctorCatMemories},
		{FixIDCodeGraphIndex, DoctorCatCodeGraph},
		{FixIDSkillsBrokenSymlinks, DoctorCatSkills},
		{FixIDSkillsSync, DoctorCatSkills},
		{FixIDHarnessMCP, DoctorCatHarness},
		{FixIDHarnessTheme, DoctorCatHarness},
		{FixIDHarnessExtensions, DoctorCatHarness},
		{FixIDHarnessLauncher, DoctorCatHarness},
	}

	actions := []DoctorFixAction{}
	for _, step := range order {
		if !planned[step.id] {
			continue
		}
		actions = append(actions, executeDoctorFix(step.id, step.cat, opts, assets...))
	}

	afterItems := runDoctorCheck(opts, assets...)
	after := BuildDoctorReport(afterItems)

	return DoctorFixReport{
		Before:     before,
		Actions:    actions,
		After:      after,
		PostAction: computeDoctorPostAction(actions),
	}
}

func executeDoctorFix(id, cat string, opts *Options, assets ...fs.FS) DoctorFixAction {
	act := DoctorFixAction{ID: id, Category: cat, Status: "fixed"}
	switch id {
	case FixIDMemDoctor:
		out, err := runMemDoctorFix()
		if err != nil {
			act.Status = "failed"
			act.Detail = formatFixErr("mem doctor --fix --yes", out, err)
			return act
		}
		act.Detail = "mem doctor --fix --yes aplicado"
		return act

	case FixIDCodeGraphIndex:
		out, err := runCodeGraphIndex()
		if err != nil {
			act.Status = "failed"
			act.Detail = formatFixErr("codegraph index", out, err)
			return act
		}
		act.Detail = "índice CodeGraph regenerado con `codegraph index`"
		return act

	case FixIDSkillsBrokenSymlinks:
		removed, err := cleanBrokenSkillSymlinks(opts.HomeDir)
		if err != nil {
			act.Status = "failed"
			act.Detail = fmt.Sprintf("error limpiando symlinks rotos: %v", err)
			return act
		}
		if len(removed) == 0 {
			act.Status = "skipped"
			act.Detail = "no había symlinks rotos"
			return act
		}
		act.Detail = fmt.Sprintf("symlinks rotos eliminados: %s", strings.Join(removed, ", "))
		return act

	case FixIDSkillsSync:
		if len(assets) == 0 {
			act.Status = "failed"
			act.Detail = "sin assets embebidos para sincronizar skills"
			return act
		}
		res, err := InstallSkills(assets[0], opts)
		if err != nil {
			act.Status = "failed"
			act.Detail = fmt.Sprintf("skills-sync falló: %v", err)
			return act
		}
		act.Detail = fmt.Sprintf("skills sincronizadas (%d embebidas, %d enlazadas)", res.Embedded, res.Linked)
		return act

	case FixIDHarnessMCP:
		if err := InstallMCPServersForOptions(opts); err != nil {
			act.Status = "failed"
			act.Detail = fmt.Sprintf("error reparando MCP: %v", err)
			return act
		}
		act.Detail = "servidores MCP registrados en Pi"
		return act

	case FixIDHarnessTheme:
		if len(assets) == 0 {
			act.Status = "failed"
			act.Detail = "sin assets embebidos para reinstalar el tema"
			return act
		}
		prefs, err := ReadUIPrefs(opts.HomeDir)
		if err != nil {
			act.Status = "failed"
			act.Detail = fmt.Sprintf("no se pudieron leer las preferencias visuales (ui.json): %v", err)
			return act
		}
		themeName := prefs.Theme
		if themeName == "" {
			themeName = DefaultThemeName
		}
		if err := InstallThemeByName(assets[0], opts.PiAgentDir, themeName); err != nil {
			act.Status = "failed"
			act.Detail = fmt.Sprintf("error reinstalando tema %s: %v", themeName, err)
			return act
		}
		act.Detail = fmt.Sprintf("tema %s reinstalado en Pi", themeName)
		return act

	case FixIDHarnessExtensions:
		if len(assets) == 0 {
			act.Status = "failed"
			act.Detail = "sin assets embebidos para reinstalar extensiones"
			return act
		}
		if err := InstallTUIExtension(assets[0], opts.PiAgentDir); err != nil {
			act.Status = "failed"
			act.Detail = fmt.Sprintf("error reinstalando extensiones TUI: %v", err)
			return act
		}
		act.Detail = "extensiones TUI reinstaladas en Pi"
		return act

	case FixIDHarnessLauncher:
		if err := InstallHarness(opts.LocalBinDir); err != nil {
			act.Status = "failed"
			act.Detail = fmt.Sprintf("error reinstalando launcher: %v", err)
			return act
		}
		act.Detail = "launcher pi-gomemory reinstalado"
		return act

	default:
		act.Status = "skipped"
		act.Detail = "remediación no reconocida"
		return act
	}
}

func cleanBrokenSkillSymlinks(homeDir string) ([]string, error) {
	repoDir := SkillRepoDir(homeDir)
	broken := findBrokenSkillSymlinks(homeDir)
	var removed []string
	var errs []error
	for _, name := range broken {
		full := filepath.Join(repoDir, name)
		linfo, err := os.Lstat(full)
		if err != nil || linfo.Mode()&os.ModeSymlink == 0 {
			continue
		}
		if _, err := os.Stat(full); err == nil {
			continue
		}
		if err := os.Remove(full); err != nil {
			errs = append(errs, fmt.Errorf("%s: %w", name, err))
			continue
		}
		removed = append(removed, name)
	}
	return removed, errors.Join(errs...)
}

func computeDoctorPostAction(actions []DoctorFixAction) string {
	needsReload := false
	for _, a := range actions {
		if a.Status != "fixed" {
			continue
		}
		switch a.ID {
		case FixIDHarnessMCP, FixIDHarnessExtensions, FixIDHarnessLauncher:
			return DoctorPostRestartPi
		case FixIDSkillsBrokenSymlinks, FixIDSkillsSync, FixIDHarnessTheme:
			needsReload = true
		}
	}
	if needsReload {
		return DoctorPostReload
	}
	return DoctorPostNone
}

func formatFixErr(cmdName, out string, err error) string {
	if out != "" {
		lines := strings.Split(out, "\n")
		tail := strings.TrimSpace(lines[len(lines)-1])
		if len(tail) > 120 {
			tail = tail[:119] + "…"
		}
		return fmt.Sprintf("%s falló: %v (%s)", cmdName, err, tail)
	}
	return fmt.Sprintf("%s falló: %v", cmdName, err)
}

func PrintDoctorFix(rep DoctorFixReport, out io.Writer) {
	if len(rep.Actions) == 0 {
		fmt.Fprintln(out, "✓ No había problemas remediables automáticamente.")
	} else {
		fmt.Fprintln(out, "\n==> Remediaciones aplicadas:")
		for _, a := range rep.Actions {
			sym := "✓"
			if a.Status == "failed" {
				sym = "✗"
			} else if a.Status == "skipped" {
				sym = "○"
			}
			fmt.Fprintf(out, "  %s [%s] %s: %s\n", sym, a.Category, a.ID, a.Detail)
		}
	}
	PrintDoctorTo(rep.After.Items, out)
	switch rep.PostAction {
	case DoctorPostRestartPi:
		fmt.Fprintln(out, "⚠ Reinicia Pi para aplicar los cambios del meta-harness.")
	case DoctorPostReload:
		fmt.Fprintln(out, "→ Ejecuta /reload en Pi para cargar las skills o el tema reparados.")
	}
}
