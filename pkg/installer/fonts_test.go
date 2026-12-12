package installer

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
)

func TestBundledFonts(t *testing.T) {
	fonts := BundledFonts()
	if len(fonts) != 4 {
		t.Fatalf("esperaba 4 Nerd Fonts embebidas, obtuve %d", len(fonts))
	}
	for _, f := range fonts {
		ttf, err := ReadBundledFontTTF(f.Asset)
		if err != nil {
			t.Fatalf("ReadBundledFontTTF(%s): %v", f.Asset, err)
		}
		if len(ttf) < 4 {
			t.Fatalf("fuente %s demasiado pequeña (%d bytes)", f.FileName, len(ttf))
		}
		// Cabecera TrueType (\x00\x01\x00\x00) u OpenType (OTTO / true).
		sig := ttf[:4]
		validSig := bytes.Equal(sig, []byte{0x00, 0x01, 0x00, 0x00}) ||
			bytes.Equal(sig, []byte("OTTO")) ||
			bytes.Equal(sig, []byte("true"))
		if !validSig {
			t.Errorf("cabecera TTF/OTF inesperada para %s: %x", f.FileName, sig)
		}
	}

	dir := t.TempDir()
	t.Setenv("PI_GOMEMORY_FONT_DIR", dir)

	res, err := InstallBundledFonts(context.Background())
	if err != nil {
		t.Fatalf("InstallBundledFonts: %v", err)
	}
	if res.Dir != dir {
		t.Fatalf("res.Dir = %q, esperaba %q", res.Dir, dir)
	}
	if len(res.Installed) != 4 || len(res.AlreadyPresent) != 0 {
		t.Fatalf("primera instalación: installed=%d already=%d", len(res.Installed), len(res.AlreadyPresent))
	}

	// Segunda ejecución debe ser idempotente.
	res2, err := InstallBundledFonts(context.Background())
	if err != nil {
		t.Fatalf("InstallBundledFonts (2da): %v", err)
	}
	if len(res2.Installed) != 0 || len(res2.AlreadyPresent) != 4 {
		t.Fatalf("segunda instalación: installed=%d already=%d", len(res2.Installed), len(res2.AlreadyPresent))
	}

	detected := DetectInstalledNerdFonts()
	if len(detected) != 4 {
		t.Fatalf("DetectInstalledNerdFonts = %v, esperaba 4", detected)
	}
}

func TestUninstallFonts(t *testing.T) {
	home := t.TempDir()
	fontDir := filepath.Join(home, "fonts")
	t.Setenv("PI_GOMEMORY_FONT_DIR", fontDir)

	opts := &Options{
		HomeDir:     home,
		PiAgentDir:  filepath.Join(home, ".pi", "agent"),
		LocalBinDir: filepath.Join(home, ".local", "bin"),
	}
	assets := fstest.MapFS{
		"themes/gomemory.json": {Data: []byte(`{"name":"gomemory"}`)},
	}

	// Instalar tema tokyo + fuentes + manifest.
	if err := InstallThemeByName(assets, opts.PiAgentDir, "tokyo"); err != nil {
		t.Fatalf("InstallThemeByName: %v", err)
	}
	if err := WriteUIPrefs(home, UIPrefs{Theme: "tokyo", GlyphStyle: GlyphNerd, InstallFonts: true}); err != nil {
		t.Fatalf("WriteUIPrefs: %v", err)
	}
	res, err := InstallBundledFonts(context.Background())
	if err != nil {
		t.Fatalf("InstallBundledFonts: %v", err)
	}
	// Crear una fuente ajena que NO debe tocar uninstall.
	foreignFont := filepath.Join(fontDir, "UserCustomNerdFont.ttf")
	if err := os.WriteFile(foreignFont, []byte("custom"), 0o644); err != nil {
		t.Fatalf("escribir fuente ajena: %v", err)
	}
	if err := WriteManifestWithMeta(opts, "v1.0.0", "tokyo", res.Dir, res.Installed); err != nil {
		t.Fatalf("WriteManifestWithMeta: %v", err)
	}

	var out bytes.Buffer
	if err := Uninstall(assets, opts, UninstallFlags{Yes: true}, &out); err != nil {
		t.Fatalf("Uninstall: %v", err)
	}

	for _, f := range res.Installed {
		if _, err := os.Stat(filepath.Join(fontDir, f)); !os.IsNotExist(err) {
			t.Errorf("la fuente instalada %s debió retirarse", f)
		}
	}
	if _, err := os.Stat(foreignFont); err != nil {
		t.Errorf("la fuente ajena %s debió conservarse: %v", foreignFont, err)
	}
	if _, err := os.Stat(filepath.Join(opts.PiAgentDir, "themes", "tokyo.json")); !os.IsNotExist(err) {
		t.Errorf("el tema tokyo.json debió retirarse")
	}
	if _, err := os.Stat(UIPrefsPath(home)); !os.IsNotExist(err) {
		t.Errorf("ui.json debió retirarse")
	}
}

func TestDoctorFontsAndTheme(t *testing.T) {
	home := t.TempDir()
	fontDir := filepath.Join(home, "fonts")
	t.Setenv("PI_GOMEMORY_FONT_DIR", fontDir)

	opts := &Options{
		HomeDir:     home,
		PiAgentDir:  filepath.Join(home, ".pi", "agent"),
		LocalBinDir: filepath.Join(home, ".local", "bin"),
	}
	assets := fstest.MapFS{
		"themes/gomemory.json": {Data: []byte(`{"name":"gomemory"}`)},
	}

	if err := InstallThemeByName(assets, opts.PiAgentDir, "nord"); err != nil {
		t.Fatalf("InstallThemeByName: %v", err)
	}
	if err := WriteUIPrefs(home, UIPrefs{Theme: "nord", GlyphStyle: GlyphNerd, InstallFonts: true}); err != nil {
		t.Fatalf("WriteUIPrefs: %v", err)
	}
	if _, err := InstallBundledFonts(context.Background()); err != nil {
		t.Fatalf("InstallBundledFonts: %v", err)
	}

	items := RunDoctor(opts, assets)
	var sawTheme, sawFonts bool
	for _, it := range items {
		if it.Name == "Tema nord en Pi" && it.Status == "OK" {
			sawTheme = true
		}
		if it.Name == "Nerd Fonts y glifos" && it.Status == "OK" && strings.Contains(it.Details, "glifos=nerd") {
			sawFonts = true
		}
	}
	if !sawTheme {
		t.Errorf("doctor no reportó Tema nord en Pi OK: %+v", items)
	}
	if !sawFonts {
		t.Errorf("doctor no reportó Nerd Fonts y glifos OK: %+v", items)
	}
}
