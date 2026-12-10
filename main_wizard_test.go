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
