package main

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"pi-gomemory/pkg/installer"
)

func TestCLIThemeAndFontsCommands(t *testing.T) {
	t.Setenv("HERDR_CONFIG_PATH", "")
	home := t.TempDir()
	fontDir := filepath.Join(home, "fonts")
	t.Setenv("PI_GOMEMORY_FONT_DIR", fontDir)

	opts := &installer.Options{
		HomeDir:     home,
		PiAgentDir:  filepath.Join(home, ".pi", "agent"),
		LocalBinDir: filepath.Join(home, ".local", "bin"),
	}

	var out bytes.Buffer
	if err := runThemeCmd(opts, []string{"--list"}, &out); err != nil {
		t.Fatalf("theme --list: %v", err)
	}
	if !strings.Contains(out.String(), "tokyo") || !strings.Contains(out.String(), "catppuccin") {
		t.Fatalf("theme --list no muestra las paletas esperadas: %s", out.String())
	}

	out.Reset()
	if err := runThemeCmd(opts, []string{"emerald"}, &out); err != nil {
		t.Fatalf("theme emerald: %v", err)
	}
	if _, err := os.Stat(filepath.Join(opts.PiAgentDir, "themes", "emerald.json")); err != nil {
		t.Fatalf("esperaba emerald.json instalado: %v", err)
	}

	out.Reset()
	if err := runFontsCmd(opts, []string{"install"}, &out); err != nil {
		t.Fatalf("fonts install: %v", err)
	}
	if !strings.Contains(out.String(), "4 instaladas") {
		t.Fatalf("salida inesperada de fonts install: %s", out.String())
	}

	out.Reset()
	if err := runFontsCmd(opts, []string{"status"}, &out); err != nil {
		t.Fatalf("fonts status: %v", err)
	}
	if !strings.Contains(out.String(), "4 Nerd Font(s)") {
		t.Fatalf("salida inesperada de fonts status: %s", out.String())
	}
}

// TestThemeCmdRespectsUIPrefsErrors cubre H-01 (HCD-120): `theme` no puede
// sobrescribir un ui.json ilegible ni anunciar éxito si no guarda las preferencias.
func TestThemeCmdRespectsUIPrefsErrors(t *testing.T) {
	t.Setenv("HERDR_CONFIG_PATH", "")

	t.Run("ui.json ilegible no se sobrescribe ni se instala el tema", func(t *testing.T) {
		home := t.TempDir()
		opts := &installer.Options{HomeDir: home, PiAgentDir: filepath.Join(home, ".pi", "agent")}
		prefsPath := installer.UIPrefsPath(home)
		if err := os.MkdirAll(filepath.Dir(prefsPath), 0o755); err != nil {
			t.Fatal(err)
		}
		corrupt := []byte("{no es json")
		if err := os.WriteFile(prefsPath, corrupt, 0o644); err != nil {
			t.Fatal(err)
		}

		var out bytes.Buffer
		err := runThemeCmd(opts, []string{"nord"}, &out)
		if err == nil {
			t.Fatalf("esperaba error con ui.json ilegible; salida: %s", out.String())
		}
		if strings.Contains(out.String(), "✓") {
			t.Fatalf("no debe anunciar éxito: %s", out.String())
		}
		got, rerr := os.ReadFile(prefsPath)
		if rerr != nil || !bytes.Equal(got, corrupt) {
			t.Fatalf("ui.json debía quedar inalterado; got %q (%v)", got, rerr)
		}
		if _, serr := os.Stat(filepath.Join(opts.PiAgentDir, "themes", "nord.json")); serr == nil {
			t.Fatal("no debía instalar el tema si las preferencias son ilegibles")
		}
	})

	t.Run("fallo al guardar ui.json se propaga", func(t *testing.T) {
		if os.Geteuid() == 0 {
			t.Skip("root ignora los permisos de solo lectura")
		}
		home := t.TempDir()
		opts := &installer.Options{HomeDir: home, PiAgentDir: filepath.Join(home, ".pi", "agent")}
		prefsDir := filepath.Dir(installer.UIPrefsPath(home))
		if err := os.MkdirAll(prefsDir, 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.Chmod(prefsDir, 0o555); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = os.Chmod(prefsDir, 0o755) })

		var out bytes.Buffer
		err := runThemeCmd(opts, []string{"nord"}, &out)
		if err == nil {
			t.Fatalf("esperaba error al no poder guardar ui.json; salida: %s", out.String())
		}
		if strings.Contains(out.String(), "✓") {
			t.Fatalf("no debe anunciar éxito: %s", out.String())
		}
	})
}

func TestInstallFlagsParsing(t *testing.T) {
	f, err := installer.ParseInstallFlags([]string{"--yes", "--theme=dracula", "--glyphs=nerd", "--no-fonts"})
	if err != nil {
		t.Fatalf("ParseInstallFlags: %v", err)
	}
	if !f.Yes || f.Theme != "dracula" || f.GlyphStyle != "nerd" || f.InstallFonts == nil || *f.InstallFonts {
		t.Fatalf("flags inesperados: %+v", f)
	}
	if _, err := installer.ParseInstallFlags([]string{"--theme=noexiste"}); err == nil {
		t.Fatal("esperaba error para paleta inexistente")
	}
	if _, err := installer.ParseInstallFlags([]string{"--glyphs=invalido"}); err == nil {
		t.Fatal("esperaba error para estilo de glifos inválido")
	}
}

func TestHCD115HerdrAutomaticReload(t *testing.T) {
	if os.PathSeparator == '\\' {
		t.Skip("la CLI de prueba usa /bin/sh")
	}
	home := t.TempDir()
	cfg := filepath.Join(home, "herdr.toml")
	log := filepath.Join(home, "reload.log")
	t.Setenv("HERDR_CONFIG_PATH", cfg)
	t.Setenv("HERDR_RELOAD_TEST_LOG", log)
	t.Setenv("HERDR_RELOAD_TEST_MODE", "")
	t.Setenv("PATH", home)
	fake := "#!/bin/sh\n[ \"$*\" = 'server reload-config' ] || exit 2\n" +
		"printf '%s\\n' \"$*\" >> \"$HERDR_RELOAD_TEST_LOG\"\n" +
		"if [ \"$HERDR_RELOAD_TEST_MODE\" = offline ]; then printf '%s\\n' '{\"error\":{\"code\":\"server_not_running\"}}'; exit 1; fi\n" +
		"printf '{\"result\":{\"type\":\"config_reload\",\"status\":\"%s\"}}\\n' \"${HERDR_RELOAD_TEST_MODE:-applied}\"\n"
	if err := os.WriteFile(filepath.Join(home, "herdr"), []byte(fake), 0700); err != nil {
		t.Fatal(err)
	}
	opts := &installer.Options{HomeDir: home, PiAgentDir: filepath.Join(home, "pi")}
	apply := func() string {
		t.Helper()
		var out bytes.Buffer
		if err := runThemeCmd(opts, []string{"gomemory"}, &out); err != nil {
			t.Fatal(err)
		}
		return out.String()
	}
	apply()
	if _, err := os.Stat(log); !os.IsNotExist(err) {
		t.Fatalf("no se debe recargar sin configuración de Herdr: %v", err)
	}
	if err := os.WriteFile(cfg, []byte("[theme]\nname = \"terminal\"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 2; i++ {
		out := apply()
		if !strings.Contains(out, "Herdr recargó") || strings.Contains(out, "Reload config") {
			t.Fatalf("esperaba recarga transparente, salida: %s", out)
		}
	}
	data, err := os.ReadFile(log)
	if err != nil || string(data) != "server reload-config\nserver reload-config\n" {
		t.Fatalf("esperaba una recarga por aplicación: %q, %v", data, err)
	}
	t.Setenv("HERDR_RELOAD_TEST_MODE", "offline")
	if out := apply(); strings.Contains(out, "⚠") || strings.Contains(out, "Herdr recargó") {
		t.Fatalf("sin sesión, no debía advertir ni afirmar que se recargó: %s", out)
	}
	t.Setenv("HERDR_RELOAD_TEST_MODE", "partial")
	if out := apply(); !strings.Contains(out, "no se pudo confirmar la recarga") || strings.Contains(out, "Herdr recargó") {
		t.Fatalf("una recarga parcial no equivale a éxito: %s", out)
	}
}

func TestHCD115HerdrPaletteSync(t *testing.T) {
	home := t.TempDir()
	cfg := filepath.Join(home, "herdr-client.toml")
	t.Setenv("HERDR_CONFIG_PATH", cfg)
	t.Setenv("PATH", t.TempDir())
	const initial = "[theme]\nname = \"terminal\"\nauto_switch = false\n[theme.custom]\n# Keep my colors\npanel_bg = \"reset\"\n'blue' = \"#123456\"\n[theme.custom.light]\ntext = \"#222222\"\n[ui]\n"
	if err := os.WriteFile(cfg, []byte(initial), 0600); err != nil {
		t.Fatal(err)
	}
	opts := &installer.Options{HomeDir: home, PiAgentDir: filepath.Join(home, ".pi", "agent")}
	apply := func(palette string) (string, string) {
		t.Helper()
		var out bytes.Buffer
		if err := runThemeCmd(opts, []string{palette}, &out); err != nil {
			t.Fatal(err)
		}
		data, err := os.ReadFile(cfg)
		if err != nil {
			t.Fatal(err)
		}
		return string(data), out.String()
	}
	last := ""
	for _, preset := range installer.PalettePresets() {
		data, out := apply(preset.Name)
		for _, want := range []string{`accent = "` + preset.Palette.Accent + `"`, `name = "terminal"`, `panel_bg = "reset"`, `'blue' = "#123456"`, "# Keep my colors", "[theme.custom.light]\ntext = \"#222222\"\n[ui]"} {
			if !strings.Contains(data, want) {
				t.Fatalf("%s: falta %q en %s", preset.Name, want, data)
			}
		}
		if strings.Count(data, "accent = ") != 1 || strings.Contains(data, "\nblue =") || !strings.Contains(out, cfg) || !strings.Contains(out, "guardado para Herdr") {
			t.Fatalf("%s: configuración o mensaje inesperado: %s\n%s", preset.Name, data, out)
		}
		last = preset.Name
	}
	_, out := apply(last)
	if !strings.Contains(out, "sin cambios") {
		t.Fatalf("esperaba un resultado idempotente: %s", out)
	}
}

func TestRunThemeCmdSyncsHerdr(t *testing.T) {
	t.Setenv("HERDR_CONFIG_PATH", "")
	t.Setenv("PATH", t.TempDir())
	home := t.TempDir()
	cfgPath := filepath.Join(home, ".config", "herdr", "config.toml")
	if err := os.MkdirAll(filepath.Dir(cfgPath), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(cfgPath, []byte("[theme]\nname = \"dracula\"\nauto_switch = false\n"), 0644); err != nil {
		t.Fatal(err)
	}

	opts := &installer.Options{
		HomeDir:     home,
		PiAgentDir:  filepath.Join(home, ".pi", "agent"),
		LocalBinDir: filepath.Join(home, ".local", "bin"),
	}

	var out bytes.Buffer
	if err := runThemeCmd(opts, []string{"tokyo"}, &out); err != nil {
		t.Fatalf("runThemeCmd(tokyo): %v", err)
	}
	data, err := os.ReadFile(cfgPath)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(data), `name = "dracula"`) || !strings.Contains(string(data), "[theme.custom]") {
		t.Fatalf("esperaba conservar el tema base y guardar los colores de tokyo:\n%s", string(data))
	}
	if !strings.Contains(out.String(), "tokyo guardado para Herdr") {
		t.Fatalf("esperaba aviso de sincronización con herdr en salida: %s", out.String())
	}

	out.Reset()
	if err := runThemeCmd(opts, []string{"claude"}, &out); err != nil {
		t.Fatalf("runThemeCmd(claude): %v", err)
	}
	data2, _ := os.ReadFile(cfgPath)
	if string(data2) == string(data) || !strings.Contains(string(data2), `name = "dracula"`) {
		t.Fatalf("claude debía actualizar los colores y conservar el tema base:\n%s", data2)
	}
}
