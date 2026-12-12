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

func TestHCD110ThemeTextContrast(t *testing.T) {
	for _, pr := range PalettePresets() {
		t.Run(pr.Name, func(t *testing.T) {
			raw, err := PiThemeJSON(pr.Name)
			if pr.Name == DefaultThemeName {
				raw, err = os.ReadFile(filepath.Join("..", "..", "themes", "gomemory.json"))
			}
			if err != nil {
				t.Fatal(err)
			}
			var theme piThemeDoc
			if err := json.Unmarshal(raw, &theme); err != nil {
				t.Fatal(err)
			}
			resolve := func(role string) string {
				value := theme.Colors[role]
				if hex := theme.Vars[value]; hex != "" {
					return hex
				}
				return value
			}
			for _, c := range []struct{ role, bg string }{
				{"mdCode", "#000000"}, {"mdCode", pr.Palette.Abismo},
				{"customMessageLabel", resolve("customMessageBg")},
			} {
				if got := ContrastRatio(resolve(c.role), c.bg); got < 4.5 {
					t.Errorf("%s sobre %s: %.2f:1, se requiere ≥4.5:1", c.role, c.bg, got)
				}
			}
		})
	}
}

func TestHCD114ThinkingBorderContrast(t *testing.T) {
	roles := []string{
		"thinkingOff",
		"thinkingMinimal",
		"thinkingLow",
		"thinkingMedium",
		"thinkingHigh",
		"thinkingXhigh",
		"thinkingMax",
		"bashMode",
	}
	checkDoc := func(t *testing.T, label string, raw []byte, p Palette) {
		t.Helper()
		var theme piThemeDoc
		if err := json.Unmarshal(raw, &theme); err != nil {
			t.Fatalf("%s: JSON inválido: %v", label, err)
		}
		resolve := func(role string) string {
			v := theme.Colors[role]
			if hex := theme.Vars[v]; hex != "" {
				return hex
			}
			return v
		}
		panelBg := resolve("userMessageBg")
		if panelBg == "" {
			panelBg = p.Panel
		}
		for _, role := range roles {
			fg := resolve(role)
			if fg == "" {
				t.Errorf("%s: rol %s sin color", label, role)
				continue
			}
			for _, bg := range []struct{ name, hex string }{
				{"panelBg", panelBg},
				{"abismo", p.Abismo},
			} {
				if got := ContrastRatio(fg, bg.hex); got < 3.0 {
					t.Errorf("%s: %s (%s) sobre %s (%s): %.2f:1, se requiere >=3.0:1", label, role, fg, bg.name, bg.hex, got)
				}
			}
		}
	}

	for _, pr := range PalettePresets() {
		t.Run(pr.Name, func(t *testing.T) {
			raw, err := PiThemeJSON(pr.Name)
			if err != nil {
				t.Fatal(err)
			}
			checkDoc(t, "PiThemeJSON("+pr.Name+")", raw, pr.Palette)
			if pr.Name == DefaultThemeName {
				embedded, err := os.ReadFile(filepath.Join("..", "..", "themes", "gomemory.json"))
				if err != nil {
					t.Fatal(err)
				}
				checkDoc(t, "themes/gomemory.json", embedded, pr.Palette)
			}
		})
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
