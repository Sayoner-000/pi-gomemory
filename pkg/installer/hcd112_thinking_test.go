package installer

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// HCD-112: el razonamiento arranca compacto (Ctrl+T plegado) en cada sesión.

func TestHCD112ThinkingDefault(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "settings.json")
	if err := os.WriteFile(path, []byte(`{"theme":"dracula","hideThinkingBlock":false,"skills":["a"]}`), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := ApplyThinkingDefault(dir); err != nil {
		t.Fatalf("ApplyThinkingDefault: %v", err)
	}
	var got map[string]any
	data, _ := os.ReadFile(path)
	if err := json.Unmarshal(data, &got); err != nil {
		t.Fatal(err)
	}
	if got["hideThinkingBlock"] != true {
		t.Fatalf("hideThinkingBlock = %v, quiero true", got["hideThinkingBlock"])
	}
	if got["theme"] != "dracula" || len(got["skills"].([]any)) != 1 {
		t.Fatalf("se perdieron otras claves: %v", got)
	}

	// Si ya vale true no reescribe el archivo.
	before, _ := os.Stat(path)
	if err := os.Chmod(path, 0o444); err != nil {
		t.Fatal(err)
	}
	defer os.Chmod(path, 0o644)
	if err := ApplyThinkingDefault(dir); err != nil {
		t.Fatalf("con true ya fijado no debe escribir: %v", err)
	}
	after, _ := os.Stat(path)
	if !after.ModTime().Equal(before.ModTime()) {
		t.Fatal("reescribió settings.json aunque ya valía true")
	}

	// Sin settings.json lo crea con la clave.
	empty := t.TempDir()
	if err := ApplyThinkingDefault(empty); err != nil {
		t.Fatal(err)
	}
	data, _ = os.ReadFile(filepath.Join(empty, "settings.json"))
	if !strings.Contains(string(data), `"hideThinkingBlock": true`) {
		t.Fatalf("settings nuevo sin la clave: %s", data)
	}
}

func hcd112Step(t *testing.T) string {
	t.Helper()
	s := GenerateHarnessScript()
	start := strings.Index(s, "thinking_default_disabled() {")
	if start < 0 {
		t.Fatal("el lanzador no define thinking_default_disabled")
	}
	end := strings.Index(s[start:], "\n# 3d. ")
	if end < 0 {
		t.Fatal("el paso 3e debe ir antes del paso 3d del lanzador")
	}
	return s[start : start+end]
}

func hcd112Run(t *testing.T, envValue string) string {
	t.Helper()
	bin := t.TempDir()
	log := filepath.Join(bin, "setup.log")
	fake := "#!/usr/bin/env bash\necho \"$*\" >> " + log + "\n"
	if err := os.WriteFile(filepath.Join(bin, "pi-gomemory-setup"), []byte(fake), 0o755); err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command("bash", "-c", "set -euo pipefail\n"+hcd112Step(t)+"\n")
	cmd.Env = append(os.Environ(), "PATH="+bin+string(os.PathListSeparator)+"/usr/bin:/bin", "PI_GOMEMORY_THINKING_DEFAULT="+envValue)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("bash: %v\n%s", err, out)
	}
	data, _ := os.ReadFile(log)
	return strings.TrimSpace(string(data))
}

func TestHCD112HarnessThinkingDefault(t *testing.T) {
	for _, v := range []string{"", "0", "false", " FALSE "} {
		if got := hcd112Run(t, v); got != "thinking-default" {
			t.Fatalf("PI_GOMEMORY_THINKING_DEFAULT=%q: setup recibió %q, quiero thinking-default", v, got)
		}
	}
	for _, v := range []string{"1", "off", "true"} {
		if got := hcd112Run(t, v); got != "" {
			t.Fatalf("PI_GOMEMORY_THINKING_DEFAULT=%q debe desactivarlo; setup recibió %q", v, got)
		}
	}
}
