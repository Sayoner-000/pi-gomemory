package installer

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestHCD115HerdrCustomPreservesUserConfig(t *testing.T) {
	t.Setenv("HERDR_CONFIG_PATH", "")
	home := t.TempDir()
	path := HerdrConfigPath(home)
	result, err := SyncHerdrThemeSelection(home, "gomemory", true)
	if err != nil || result.Changed || result.Skipped == "" {
		t.Fatalf("config ausente: %+v, %v", result, err)
	}
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatalf("no debe crear el archivo: %v", err)
	}
	for _, config := range []string{
		"[theme]\n\"auto_switch\" = true\nlight_name = \"catppuccin-latte\"\n",
		"[\"theme\".\"custom\"]\naccent = \"#112233\"\n",
		"values = [\n  [1],\n]\ntheme.custom.accent = \"#112233\"\n",
		"[theme]\ncustom = { accent = \"#112233\" }\n",
		"[[theme.custom]]\naccent = \"#112233\"\n",
	} {
		if changed, skipped := updateHerdrTheme(config, "gomemory", PalettePresets()[0].Palette, true); changed != config || skipped == "" {
			t.Fatalf("no debe escribir %q, obtuvo %q (%s)", config, changed, skipped)
		}
	}
	const config = "[theme]\r\nname = \"terminal\"\r\n[theme.custom]\r\naccent = \"#123456\" # pi-gomemory: #abcdef\r\n[theme.custom.dark]\r\ntext = \"#abcdef\"\r\n"
	data, reason := updateHerdrTheme(config, "gomemory", PalettePresets()[0].Palette, true)
	if reason != "" || !strings.Contains(data, "accent = \"#123456\"") || !strings.HasSuffix(data, "[theme.custom.dark]\r\ntext = \"#abcdef\"\r\n") || strings.Contains(strings.ReplaceAll(data, "\r\n", ""), "\n") || strings.Contains(data, "panel_bg") {
		t.Fatalf("edición inesperada: %q (%s)", data, reason)
	}
}

func TestHCD114HerdrThemeSync(t *testing.T) {
	t.Setenv("HERDR_CONFIG_PATH", "")
	// 1. Mapa de equivalencias entre paletas de Pi y temas integrados de herdr.
	cases := []struct {
		piTheme string
		want    string
		ok      bool
	}{
		{"tokyo", "tokyo-night", true},
		{"nord", "nord", true},
		{"catppuccin", "catppuccin", true},
		{"rosepine", "rose-pine", true},
		{"dracula", "dracula", true},
		{"gomemory", "", false},
		{"claude", "", false},
		{"obsidian", "", false},
		{"emerald", "", false},
	}
	for _, tc := range cases {
		got, ok := HerdrThemeForPalette(tc.piTheme)
		if got != tc.want || ok != tc.ok {
			t.Errorf("HerdrThemeForPalette(%q) = (%q, %v), esperaba (%q, %v)", tc.piTheme, got, ok, tc.want, tc.ok)
		}
	}

	// 2. Si ~/.config/herdr/config.toml no existe, no lo crea.
	emptyHome := t.TempDir()
	if synced, err := SyncHerdrTheme(emptyHome, "tokyo"); err != nil || synced != "" {
		t.Fatalf("sin config.toml: synced=%q err=%v, esperaba (\"\", nil)", synced, err)
	}
	if _, err := os.Stat(HerdrConfigPath(emptyHome)); !os.IsNotExist(err) {
		t.Fatalf("no debía crear config.toml inexistente")
	}

	// 3. Reemplaza name en [theme] conservando comentarios y demás secciones.
	home := t.TempDir()
	cfgPath := HerdrConfigPath(home)
	if err := os.MkdirAll(filepath.Dir(cfgPath), 0755); err != nil {
		t.Fatal(err)
	}
	initial := "onboarding = false\n[theme]\nname = \"dracula\"\nauto_switch = false\n\n[ui]\nshow_agent_labels_on_pane_borders = false\n\n# Atajo\n[[keys.command]]\nkey = \"prefix+shift+v\"\n"
	if err := os.WriteFile(cfgPath, []byte(initial), 0644); err != nil {
		t.Fatal(err)
	}

	synced, err := SyncHerdrTheme(home, "tokyo")
	if err != nil {
		t.Fatalf("SyncHerdrTheme(tokyo): %v", err)
	}
	if synced != "tokyo-night" {
		t.Fatalf("synced = %q, esperaba tokyo-night", synced)
	}
	data, err := os.ReadFile(cfgPath)
	if err != nil {
		t.Fatal(err)
	}
	got := string(data)
	if !strings.Contains(got, `name = "tokyo-night"`) {
		t.Fatalf("esperaba name = \"tokyo-night\" en:\n%s", got)
	}
	if strings.Contains(got, `name = "dracula"`) {
		t.Fatalf("no debía quedar dracula en:\n%s", got)
	}
	if !strings.Contains(got, "auto_switch = false") || !strings.Contains(got, "[[keys.command]]") || !strings.Contains(got, "# Atajo") {
		t.Fatalf("se perdieron comentarios o secciones en:\n%s", got)
	}

	// 4. Paleta sin equivalente en herdr no modifica el archivo.
	if synced, err := SyncHerdrTheme(home, "claude"); err != nil || synced != "" {
		t.Fatalf("SyncHerdrTheme(claude) = (%q, %v), esperaba (\"\", nil)", synced, err)
	}
	afterClaude, _ := os.ReadFile(cfgPath)
	if string(afterClaude) != got {
		t.Fatalf("claude modificó config.toml inesperadamente")
	}

	// 5. [theme] sin clave name activa (solo comentada): inserta name debajo de [theme].
	commented := "[theme]\n# name = \"catppuccin\"\nauto_switch = false\n"
	if err := os.WriteFile(cfgPath, []byte(commented), 0644); err != nil {
		t.Fatal(err)
	}
	if synced, err := SyncHerdrTheme(home, "nord"); err != nil || synced != "nord" {
		t.Fatalf("SyncHerdrTheme(nord) = (%q, %v)", synced, err)
	}
	afterNord, _ := os.ReadFile(cfgPath)
	if !strings.Contains(string(afterNord), "[theme]\nname = \"nord\"\n") {
		t.Fatalf("esperaba name = \"nord\" bajo [theme] en:\n%s", string(afterNord))
	}

	// 6. Archivo sin sección [theme]: la añade al final.
	noSection := "onboarding = false\n[ui]\nshow_agent_labels_on_pane_borders = false\n"
	if err := os.WriteFile(cfgPath, []byte(noSection), 0644); err != nil {
		t.Fatal(err)
	}
	if synced, err := SyncHerdrTheme(home, "rosepine"); err != nil || synced != "rose-pine" {
		t.Fatalf("SyncHerdrTheme(rosepine) = (%q, %v)", synced, err)
	}
	afterRose, _ := os.ReadFile(cfgPath)
	if !strings.Contains(string(afterRose), "[theme]\nname = \"rose-pine\"\n") {
		t.Fatalf("esperaba [theme] añadido al final en:\n%s", string(afterRose))
	}
}
