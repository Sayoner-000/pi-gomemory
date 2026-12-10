package installer

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"testing/fstest"
)

func TestPalettePresetsContrastAndThemeJSON(t *testing.T) {
	presets := PalettePresets()
	if len(presets) != 9 {
		t.Fatalf("esperaba 9 paletas, obtuve %d", len(presets))
	}
	for _, pr := range presets {
		if warns := CheckPaletteContrast(pr.Palette); len(warns) > 0 {
			t.Errorf("paleta %s con contraste insuficiente: %v", pr.Name, warns)
		}
		raw, err := PiThemeJSON(pr.Name)
		if err != nil {
			t.Fatalf("PiThemeJSON(%s): %v", pr.Name, err)
		}
		var doc map[string]any
		if err := json.Unmarshal(raw, &doc); err != nil {
			t.Fatalf("JSON inválido para %s: %v", pr.Name, err)
		}
		if doc["name"] != pr.Name {
			t.Errorf("tema %s: name=%v", pr.Name, doc["name"])
		}
	}
	if _, err := ResolvePalette("inexistente"); err == nil {
		t.Fatal("esperaba error para paleta inexistente")
	}
}

func TestInstallThemeByNameAndUIPrefs(t *testing.T) {
	home := t.TempDir()
	piDir := filepath.Join(home, ".pi", "agent")
	assets := fstest.MapFS{
		"themes/gomemory.json": {Data: []byte(`{"name":"gomemory"}`)},
	}

	if err := InstallThemeByName(assets, piDir, "tokyo"); err != nil {
		t.Fatalf("InstallThemeByName(tokyo): %v", err)
	}
	if _, err := os.Stat(filepath.Join(piDir, "themes", "tokyo.json")); err != nil {
		t.Fatalf("esperaba tokyo.json en themes/: %v", err)
	}
	settings, err := readJSONObject(filepath.Join(piDir, "settings.json"))
	if err != nil {
		t.Fatalf("leer settings.json: %v", err)
	}
	var active string
	if err := json.Unmarshal(settings["theme"], &active); err != nil || active != "tokyo" {
		t.Fatalf("settings.theme = %q (err=%v), esperaba tokyo", active, err)
	}

	// UIPrefs round-trip incluyendo InstallFonts=false explícito.
	want := UIPrefs{Theme: "tokyo", GlyphStyle: GlyphNerd, InstallFonts: false}
	if err := WriteUIPrefs(home, want); err != nil {
		t.Fatalf("WriteUIPrefs: %v", err)
	}
	got, err := ReadUIPrefs(home)
	if err != nil {
		t.Fatalf("ReadUIPrefs: %v", err)
	}
	if got != want {
		t.Fatalf("ReadUIPrefs = %+v, esperaba %+v", got, want)
	}
}
