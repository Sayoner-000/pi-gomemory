package installer

import (
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestHCD136DoctorJSON(t *testing.T) {
	t.Run("detecta problemas de mem doctor --json como remediables en categoría memories", func(t *testing.T) {
		orig := runMemDoctorJSON
		t.Cleanup(func() { runMemDoctorJSON = orig })

		runMemDoctorJSON = func() ([]byte, error) {
			return []byte(`{"version":"2.74.1","problems":2,"search_index":{"divergent":1}}`), nil
		}
		item := memDoctorItem()
		if item.Category != DoctorCatMemories {
			t.Fatalf("categoría esperada %q, obtuve %q", DoctorCatMemories, item.Category)
		}
		if item.Status != "WARN" && item.Status != "FAIL" {
			t.Fatalf("estado esperado WARN o FAIL, obtuve %q", item.Status)
		}
		if !item.Fixable || item.FixID != FixIDMemDoctor {
			t.Fatalf("esperaba fixable=true y fix_id=%q, obtuve fixable=%v fix_id=%q", FixIDMemDoctor, item.Fixable, item.FixID)
		}

		runMemDoctorJSON = func() ([]byte, error) {
			return []byte(`{"version":"2.74.1","problems":0,"search_index":{"divergent":0}}`), nil
		}
		okItem := memDoctorItem()
		if okItem.Status != "OK" || okItem.Fixable {
			t.Fatalf("esperaba OK y fixable=false, obtuve %+v", okItem)
		}

		// ADM: mem doctor --json con error de ejecución + JSON válido sin problemas no debe reportar OK.
		runMemDoctorJSON = func() ([]byte, error) {
			return []byte(`{"version":"2.74.1","problems":0,"search_index":{"divergent":0}}`), errors.New("exit status 1")
		}
		errItem := memDoctorItem()
		if errItem.Status == "OK" || errItem.Fixable {
			t.Fatalf("con error de ejecución no debe reportar OK ni Fixable: %+v", errItem)
		}
	})

	t.Run("detecta symlinks rotos en ~/.pi-gomemory/skills como remediables en categoría skills", func(t *testing.T) {
		home := t.TempDir()
		repoDir := SkillRepoDir(home)
		if err := os.MkdirAll(repoDir, 0o755); err != nil {
			t.Fatal(err)
		}
		// Symlink válido
		validTarget := filepath.Join(home, "valid-skill")
		if err := os.MkdirAll(validTarget, 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.Symlink(validTarget, filepath.Join(repoDir, "good-skill")); err != nil {
			t.Fatal(err)
		}
		// Symlink roto
		if err := os.Symlink(filepath.Join(home, "does-not-exist"), filepath.Join(repoDir, "broken-skill")); err != nil {
			t.Fatal(err)
		}

		item := brokenSkillSymlinksItem(home)
		if item.Category != DoctorCatSkills {
			t.Fatalf("categoría esperada %q, obtuve %q", DoctorCatSkills, item.Category)
		}
		if item.Status != "WARN" || !item.Fixable || item.FixID != FixIDSkillsBrokenSymlinks {
			t.Fatalf("esperaba WARN remediable, obtuve %+v", item)
		}
		if !strings.Contains(item.Details, "broken-skill") {
			t.Fatalf("el detalle debe nombrar broken-skill, obtuve %q", item.Details)
		}
	})

	t.Run("BuildDoctorReport genera JSON estable con resumen y categorías", func(t *testing.T) {
		items := []CheckItem{
			{Name: "Memorias gomemory", Status: "FAIL", Details: "2 problemas", Category: DoctorCatMemories, Fixable: true, FixID: FixIDMemDoctor},
			{Name: "Symlinks de skills", Status: "WARN", Details: "broken-skill", Category: DoctorCatSkills, Fixable: true, FixID: FixIDSkillsBrokenSymlinks},
			{Name: "Tema gomemory en Pi", Status: "OK", Details: "/tmp/theme.json", Category: DoctorCatHarness},
			{Name: "Agente claude", Status: "INFO", Details: "activo", Category: DoctorCatOther},
		}
		rep := BuildDoctorReport(items)
		if rep.Summary.Fail != 1 || rep.Summary.Warn != 1 || rep.Summary.OK != 1 || rep.Summary.Info != 1 || rep.Summary.Fixable != 2 {
			t.Fatalf("resumen inesperado: %+v", rep.Summary)
		}
		raw, err := json.Marshal(rep)
		if err != nil {
			t.Fatalf("marshal falló: %v", err)
		}
		var decoded map[string]any
		if err := json.Unmarshal(raw, &decoded); err != nil {
			t.Fatalf("unmarshal falló: %v", err)
		}
		if _, ok := decoded["items"]; !ok {
			t.Fatalf("falta clave items en JSON: %s", string(raw))
		}
		if _, ok := decoded["summary"]; !ok {
			t.Fatalf("falta clave summary en JSON: %s", string(raw))
		}
	})
}

func TestHCD136DoctorFix(t *testing.T) {
	t.Run("remedia memories, codegraph y symlinks rotos sin borrar enlaces válidos y calcula post_action=reload", func(t *testing.T) {
		home := t.TempDir()
		repoDir := SkillRepoDir(home)
		if err := os.MkdirAll(repoDir, 0o755); err != nil {
			t.Fatal(err)
		}
		validTarget := filepath.Join(home, "valid-skill")
		if err := os.MkdirAll(validTarget, 0o755); err != nil {
			t.Fatal(err)
		}
		validLink := filepath.Join(repoDir, "good-skill")
		if err := os.Symlink(validTarget, validLink); err != nil {
			t.Fatal(err)
		}
		brokenLink := filepath.Join(repoDir, "broken-skill")
		if err := os.Symlink(filepath.Join(home, "missing-target"), brokenLink); err != nil {
			t.Fatal(err)
		}

		origMem := runMemDoctorFix
		origCG := runCodeGraphIndex
		origCheck := runDoctorCheck
		t.Cleanup(func() {
			runMemDoctorFix = origMem
			runCodeGraphIndex = origCG
			runDoctorCheck = origCheck
		})

		memCalled := false
		cgCalled := false
		runMemDoctorFix = func() (string, error) {
			memCalled = true
			return "repaired", nil
		}
		runCodeGraphIndex = func() (string, error) {
			cgCalled = true
			return "indexed", nil
		}
		calls := 0
		runDoctorCheck = func(opts *Options, assets ...fs.FS) []CheckItem {
			calls++
			memItem := CheckItem{Name: "Memorias gomemory", Status: "FAIL", Details: "1 problema", Category: DoctorCatMemories, Fixable: true, FixID: FixIDMemDoctor}
			if memCalled {
				memItem = CheckItem{Name: "Memorias gomemory", Status: "OK", Details: "sin problemas", Category: DoctorCatMemories}
			}
			cgItem := CheckItem{Name: "Índice CodeGraph", Status: "WARN", Details: "desfasado", Category: DoctorCatCodeGraph, Fixable: true, FixID: FixIDCodeGraphIndex}
			if cgCalled {
				cgItem = CheckItem{Name: "Índice CodeGraph", Status: "OK", Details: "al día", Category: DoctorCatCodeGraph}
			}
			return []CheckItem{
				memItem,
				cgItem,
				brokenSkillSymlinksItem(opts.HomeDir),
				{Name: "Plugin pi-antigravity (Google)", Status: "WARN", Details: "manual", Category: DoctorCatHarness, Fixable: false},
			}
		}

		opts := &Options{HomeDir: home, PiAgentDir: filepath.Join(home, ".pi", "agent"), LocalBinDir: filepath.Join(home, ".local", "bin")}
		rep := RunDoctorFix(opts, nil)

		if !memCalled || !cgCalled {
			t.Fatalf("esperaba ejecutar mem doctor --fix y codegraph index: mem=%v cg=%v", memCalled, cgCalled)
		}
		if _, err := os.Lstat(brokenLink); !os.IsNotExist(err) {
			t.Fatalf("el symlink roto debía eliminarse: err=%v", err)
		}
		if _, err := os.Lstat(validLink); err != nil {
			t.Fatalf("el symlink válido NO debe borrarse: err=%v", err)
		}
		if rep.PostAction != DoctorPostReload {
			t.Fatalf("post_action esperado %q (solo skills/mem/cg remediados), obtuve %q", DoctorPostReload, rep.PostAction)
		}
		if rep.After.Summary.Fail != 0 || rep.After.Summary.Fixable != 0 {
			t.Fatalf("después de remediar esperaba 0 fail y 0 fixable: %+v", rep.After.Summary)
		}
		if calls != 2 {
			t.Fatalf("esperaba 2 llamadas a diagnóstico (antes y después), obtuve %d", calls)
		}
	})

	t.Run("filtra por categoría y devuelve post_action=restart_pi al remediar launcher y none solo con memories", func(t *testing.T) {
		home := t.TempDir()
		origMem := runMemDoctorFix
		origCheck := runDoctorCheck
		t.Cleanup(func() {
			runMemDoctorFix = origMem
			runDoctorCheck = origCheck
		})

		memCalled := false
		runMemDoctorFix = func() (string, error) {
			memCalled = true
			return "ok", nil
		}
		runDoctorCheck = func(opts *Options, assets ...fs.FS) []CheckItem {
			return []CheckItem{
				{Name: "Memorias gomemory", Status: "FAIL", Details: "1 problema", Category: DoctorCatMemories, Fixable: true, FixID: FixIDMemDoctor},
				{Name: "Launcher Herdr (pi-gomemory)", Status: "WARN", Details: "no instalado", Category: DoctorCatHarness, Fixable: true, FixID: FixIDHarnessLauncher},
			}
		}

		opts := &Options{HomeDir: home, PiAgentDir: filepath.Join(home, ".pi", "agent"), LocalBinDir: filepath.Join(home, ".local", "bin")}
		repHarness := RunDoctorFix(opts, []string{DoctorCatHarness})
		if memCalled {
			t.Fatalf("con --only=harness no debía ejecutar mem doctor --fix")
		}
		if repHarness.PostAction != DoctorPostRestartPi {
			t.Fatalf("al remediar launcher esperaba post_action=%q, obtuve %q", DoctorPostRestartPi, repHarness.PostAction)
		}
		if _, err := os.Stat(filepath.Join(opts.LocalBinDir, "pi-gomemory")); err != nil {
			t.Fatalf("esperaba launcher instalado: %v", err)
		}

		repMem := RunDoctorFix(opts, []string{DoctorCatMemories})
		if !memCalled {
			t.Fatalf("con --only=memories debía ejecutar mem doctor --fix")
		}
		if repMem.PostAction != DoctorPostNone {
			t.Fatalf("solo con memories esperaba post_action=%q, obtuve %q", DoctorPostNone, repMem.PostAction)
		}
	})

	t.Run("H-01: con ui.json ilegible no reinstala tema por defecto ni marca fixed", func(t *testing.T) {
		home := t.TempDir()
		piAgent := filepath.Join(home, ".pi", "agent")
		if err := os.MkdirAll(piAgent, 0o755); err != nil {
			t.Fatal(err)
		}
		uiPath := UIPrefsPath(home)
		if err := os.MkdirAll(filepath.Dir(uiPath), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(uiPath, []byte("{corrupt json"), 0o600); err != nil {
			t.Fatal(err)
		}
		settingsPath := filepath.Join(piAgent, "settings.json")
		if err := os.WriteFile(settingsPath, []byte(`{"theme":"catppuccin-mocha"}`), 0o600); err != nil {
			t.Fatal(err)
		}

		origCheck := runDoctorCheck
		t.Cleanup(func() { runDoctorCheck = origCheck })
		runDoctorCheck = func(opts *Options, assets ...fs.FS) []CheckItem {
			return []CheckItem{
				{Name: "Tema en Pi", Status: "FAIL", Details: "archivo de tema ausente", Category: DoctorCatHarness, Fixable: true, FixID: FixIDHarnessTheme},
			}
		}

		opts := &Options{HomeDir: home, PiAgentDir: piAgent, LocalBinDir: filepath.Join(home, ".local", "bin")}
		rep := RunDoctorFix(opts, []string{DoctorCatHarness}, os.DirFS(t.TempDir()))
		if len(rep.Actions) != 1 || rep.Actions[0].Status != "failed" {
			t.Fatalf("esperaba acción failed con ui.json corrupto, obtuve %+v", rep.Actions)
		}
		if rep.PostAction != DoctorPostNone {
			t.Fatalf("con fallo no debe pedir reload ni restart_pi: %q", rep.PostAction)
		}
		raw, err := os.ReadFile(settingsPath)
		if err != nil {
			t.Fatal(err)
		}
		if string(raw) != `{"theme":"catppuccin-mocha"}` {
			t.Fatalf("settings.json fue modificado indebidamente: %s", string(raw))
		}
		if _, err := os.Stat(filepath.Join(piAgent, "themes", DefaultThemeName+".json")); !os.IsNotExist(err) {
			t.Fatalf("no debía crear themes/%s.json con ui.json corrupto: err=%v", DefaultThemeName, err)
		}
	})

	t.Run("P1/H-02: RunDoctorFix con categoría vacía o inválida falla cerrado sin actions ni llamadas a mem", func(t *testing.T) {
		home := t.TempDir()
		origMem := runMemDoctorFix
		origCheck := runDoctorCheck
		t.Cleanup(func() {
			runMemDoctorFix = origMem
			runDoctorCheck = origCheck
		})

		memCalled := false
		runMemDoctorFix = func() (string, error) {
			memCalled = true
			return "ok", nil
		}
		calls := 0
		runDoctorCheck = func(opts *Options, assets ...fs.FS) []CheckItem {
			calls++
			return []CheckItem{
				{Name: "Memorias gomemory", Status: "FAIL", Details: "1 problema", Category: DoctorCatMemories, Fixable: true, FixID: FixIDMemDoctor},
			}
		}

		opts := &Options{HomeDir: home, PiAgentDir: filepath.Join(home, ".pi", "agent"), LocalBinDir: filepath.Join(home, ".local", "bin")}
		for _, bad := range [][]string{{""}, {"   "}, {"invalida"}, {DoctorCatMemories, ""}} {
			calls = 0
			rep := RunDoctorFix(opts, bad)
			if memCalled {
				t.Fatalf("con onlyCategories=%q no debía invocar mem doctor --fix", bad)
			}
			if len(rep.Actions) != 0 {
				t.Fatalf("con onlyCategories=%q esperaba 0 actions, obtuve %+v", bad, rep.Actions)
			}
			if rep.PostAction != DoctorPostNone {
				t.Fatalf("con onlyCategories=%q esperaba post_action=none, obtuve %q", bad, rep.PostAction)
			}
			if rep.After.Summary != rep.Before.Summary || calls != 1 {
				t.Fatalf("con onlyCategories=%q esperaba Before==After y 1 llamada, obtuve calls=%d before=%+v after=%+v", bad, calls, rep.Before.Summary, rep.After.Summary)
			}
		}
	})

	t.Run("P4/H-05: readTailLimited acota 10 MiB sintéticos a <= 64 KiB y conserva la cola del error", func(t *testing.T) {
		const tenMiB = 10 << 20
		line := strings.Repeat("SYNTH-0123456789", 64) + "\n"
		var sb strings.Builder
		sb.Grow(tenMiB + 128)
		for sb.Len() < tenMiB {
			sb.WriteString(line)
		}
		const sentinel = "SYNTH-FINAL-ERROR-TAIL: fallo real"
		sb.WriteString(sentinel + "\n")

		tail, truncated, err := readTailLimited(strings.NewReader(sb.String()), maxDoctorCmdOutputBytes)
		if err != nil {
			t.Fatalf("readTailLimited falló: %v", err)
		}
		if !truncated {
			t.Fatalf("esperaba truncated=true con entrada de 10 MiB")
		}
		if len(tail) > maxDoctorCmdOutputBytes {
			t.Fatalf("buffer retenido (%d) excede límite %d", len(tail), maxDoctorCmdOutputBytes)
		}
		detail := formatFixErr("mem doctor --fix --yes", strings.TrimSpace(string(tail)), errors.New("exit status 1"))
		if !strings.Contains(detail, sentinel) {
			t.Fatalf("la cola del error no se conservó en detail: %q", detail)
		}
	})
}
