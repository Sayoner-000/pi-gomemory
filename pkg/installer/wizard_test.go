package installer

import (
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestTUISelectMultiSelectAndConfirmBox(t *testing.T) {
	t.Setenv("NO_COLOR", "1")

	// Select: down, enter -> segunda opción ("tokyo").
	in := bytes.NewBufferString("j\r")
	var out bytes.Buffer
	ui := newTTYUI(in, &out, "gomemory")
	got, err := ui.Select("Tema", []WizardOption{
		{Value: "gomemory", Label: "gomemory", Description: "defecto"},
		{Value: "tokyo", Label: "tokyo", Description: "noche"},
	}, 0, func(val string) []string {
		return RenderPiPreview(val, GlyphNerd, false)
	})
	if err != nil {
		t.Fatalf("Select: %v", err)
	}
	if got != "tokyo" {
		t.Fatalf("Select = %q, esperaba tokyo", got)
	}

	// MultiSelect: intentar desmarcar item Locked (espacio no cambia), bajar, desmarcar opcional, enter.
	in2 := bytes.NewBufferString(" j \r")
	out.Reset()
	ui2 := newTTYUI(in2, &out, "gomemory")
	sel, err := ui2.MultiSelect("Componentes", []WizardOption{
		{Value: "pi", Label: "pi", Locked: true},
		{Value: "herdr", Label: "herdr", Locked: false},
	}, map[string]bool{"pi": true, "herdr": true})
	if err != nil {
		t.Fatalf("MultiSelect: %v", err)
	}
	if !sel["pi"] {
		t.Error("el componente obligatorio pi no debe poder desmarcarse")
	}
	if sel["herdr"] {
		t.Error("el componente opcional herdr debió quedar desmarcado")
	}

	// ConfirmBox: right (Saltar), enter.
	in3 := bytes.NewBufferString("l\r")
	out.Reset()
	ui3 := newTTYUI(in3, &out, "gomemory")
	dec, err := ui3.ConfirmBox("Fuentes", []string{"Detalle 1"}, true)
	if err != nil {
		t.Fatalf("ConfirmBox: %v", err)
	}
	if dec != DecisionSkip {
		t.Fatalf("ConfirmBox = %v, esperaba DecisionSkip", dec)
	}
}

func TestHCD110WizardNarrowFrame(t *testing.T) {
	options := []WizardOption{{Value: "a", Label: "Primera", Description: strings.Repeat("descripción ", 8)}, {Value: "b", Label: "Segunda"}}
	for _, tc := range []struct {
		name string
		run  func(*ttyUI) error
	}{
		{"selector", func(ui *ttyUI) error {
			_, err := ui.Select("Paleta y tema de Pi", options, 0, func(string) []string {
				return []string{ui.p().Paint("muted", strings.Repeat("Vista previa ", 8), false)}
			})
			return err
		}},
		{"componentes", func(ui *ttyUI) error {
			_, err := ui.MultiSelect("Componentes", options, nil)
			return err
		}},
		{"confirmación", func(ui *ttyUI) error {
			_, err := ui.ConfirmBox("Confirmar", []string{strings.Repeat("Detalle ", 9)}, true)
			return err
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var out bytes.Buffer
			ui := newTTYUI(bytes.NewBufferString("jq"), &out, "gomemory")
			ui.width, ui.color = 38, true
			if err := tc.run(ui); !errors.Is(err, ErrWizardCancelled) {
				t.Fatalf("cancelación: %v", err)
			}
			for _, line := range strings.Split(out.String(), "\n") {
				if got := visibleWidth(line); got > ui.width {
					t.Errorf("fila de %d columnas supera %d: %q", got, ui.width, line)
				}
			}
		})
	}
}

func TestHCD110WizardAutoGlyphPreview(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("PI_GOMEMORY_FONT_DIR", dir)
	if err := os.Mkdir(filepath.Join(dir, "FakeNerdFont.ttf"), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "Nerd-notes.txt"), []byte("notes"), 0644); err != nil {
		t.Fatal(err)
	}
	brand := func(style GlyphStyle) string { return RenderPiPreview("gomemory", style, false)[0] }
	if !strings.Contains(brand(GlyphAuto), "◆ mem") || !strings.Contains(brand(GlyphNerd), "\uF0E7 mem") {
		t.Fatal("auto sin fuentes debe usar Unicode, sin afectar Nerd explícito")
	}
	if err := os.WriteFile(filepath.Join(dir, "JetBrainsMonoNerdFont-Regular.ttf"), []byte("ttf"), 0644); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(brand(GlyphAuto), "\uF0E7 mem") || !strings.Contains(brand(GlyphUnicode), "◆ mem") {
		t.Fatal("auto con fuente debe usar Nerd, sin afectar Unicode explícito")
	}
}

func TestHCD111FooterPreview(t *testing.T) {
	for _, tc := range []struct {
		style GlyphStyle
		color bool
	}{{GlyphNerd, true}, {GlyphUnicode, true}, {GlyphUnicode, false}} {
		lines := RenderPiPreview("gomemory", tc.style, tc.color)
		joined := strings.Join(lines[:2], "\n")
		if !strings.Contains(lines[0], "mem") || !strings.Contains(lines[0], "HCD-096") || !strings.Contains(lines[1], "PLAN ON") || !strings.Contains(lines[1], "MCP 2") {
			t.Fatalf("la muestra no comparte las dos filas del pie: %q", lines)
		}
		if want := tc.style == GlyphNerd && tc.color; strings.Contains(joined, "\uE0B6") != want || strings.Contains(joined, "\uE0B4") != want {
			t.Fatalf("remates inesperados para %+v: %q", tc, joined)
		}
		if tc.color {
			if got := strings.Count(joined, ";48;2;"); got != 3 {
				t.Fatalf("esperaba tres fondos para mem, HCD y PLAN; obtuve %d: %q", got, joined)
			}
		} else if strings.Contains(joined, "\x1b") {
			t.Fatal("la muestra sin color contiene ANSI")
		}
	}
}

func TestWizardFullFlowAndCancel(t *testing.T) {
	t.Setenv("NO_COLOR", "1")
	home := t.TempDir()
	t.Setenv("PI_GOMEMORY_FONT_DIR", filepath.Join(home, "fonts"))
	opts := &Options{
		HomeDir:     home,
		PiAgentDir:  filepath.Join(home, ".pi", "agent"),
		LocalBinDir: filepath.Join(home, ".local", "bin"),
	}

	// Secuencia de teclas:
	// 1. Tema: down, down -> tokyo (idx 2), enter
	// 2. Glifos: down -> nerd (idx 1), enter
	// 3. Componentes: enter (dejar todos marcados)
	// 4. MCPs: down, space (desmarcar codegraph -> lite=true), enter
	// 5. Codemode: down (direct -> off), enter
	// 6. Fuentes: enter (Aplicar)
	// 7. Resumen final: enter (Aplicar)
	keys := "jj\r" + "j\r" + "\r" + "j \r" + "j\r" + "\r" + "\r"
	var out bytes.Buffer
	base, err := DefaultInstallPlan(opts)
	if err != nil {
		t.Fatalf("DefaultInstallPlan: %v", err)
	}
	plan, err := RunWizard(opts, base, bytes.NewBufferString(keys), &out)
	if err != nil {
		t.Fatalf("RunWizard: %v", err)
	}
	if plan.Theme != "tokyo" {
		t.Errorf("Theme = %q, esperaba tokyo", plan.Theme)
	}
	if plan.GlyphStyle != GlyphNerd {
		t.Errorf("GlyphStyle = %q, esperaba nerd", plan.GlyphStyle)
	}
	if !plan.LiteMode {
		t.Error("esperaba LiteMode=true al desmarcar codegraph")
	}
	if plan.CodemodeEnabled {
		t.Error("esperaba CodemodeEnabled=false al elegir direct")
	}
	if !plan.InstallFonts {
		t.Error("esperaba InstallFonts=true")
	}
	if !strings.Contains(out.String(), "Resumen de instalación") {
		t.Errorf("la salida del wizard no contiene el resumen final")
	}

	// Cancelación con 'q' en el primer paso.
	out.Reset()
	_, err = RunWizard(opts, base, bytes.NewBufferString("q"), &out)
	if !errors.Is(err, ErrWizardCancelled) {
		t.Fatalf("esperaba ErrWizardCancelled, obtuve %v", err)
	}
}

func TestWizardThemePicker(t *testing.T) {
	t.Setenv("NO_COLOR", "1")
	home := t.TempDir()
	opts := &Options{
		HomeDir:     home,
		PiAgentDir:  filepath.Join(home, ".pi", "agent"),
		LocalBinDir: filepath.Join(home, ".local", "bin"),
	}

	// Bajar dos posiciones desde gomemory (0 -> 1 claude -> 2 tokyo) y confirmar.
	var out bytes.Buffer
	got, err := RunThemePicker(opts, bytes.NewBufferString("jj\r"), &out)
	if err != nil {
		t.Fatalf("RunThemePicker: %v", err)
	}
	if got != "tokyo" {
		t.Fatalf("RunThemePicker = %q, esperaba tokyo", got)
	}
	if !strings.Contains(out.String(), "Selector interactivo de paleta y tema para Pi") {
		t.Errorf("salida sin cabecera esperada: %s", out.String())
	}

	// Cancelar con Esc/q devuelve ErrWizardCancelled.
	out.Reset()
	_, err = RunThemePicker(opts, bytes.NewBufferString("q"), &out)
	if !errors.Is(err, ErrWizardCancelled) {
		t.Fatalf("esperaba ErrWizardCancelled, obtuve %v", err)
	}
}

type mockPendingReader struct {
	*bytes.Reader
	pending bool
}

func (m *mockPendingReader) HasPending(int) bool {
	return m.pending && m.Reader.Len() > 0
}

func TestTUIArrowKeysCSIAndSS3AndStandaloneEsc(t *testing.T) {
	t.Setenv("NO_COLOR", "1")
	opts := []WizardOption{
		{Value: "gomemory", Label: "gomemory"},
		{Value: "claude", Label: "claude"},
		{Value: "tokyo", Label: "tokyo"},
	}

	// Flecha abajo CSI (\x1b[B), flecha abajo SS3 (\x1bOB), secuencia desconocida (\x1b[I), Enter -> tokyo.
	var out bytes.Buffer
	r := &mockPendingReader{Reader: bytes.NewReader([]byte("\x1b[B\x1bOB\x1b[I\r")), pending: true}
	ui := newTTYUI(r, &out, "gomemory")
	got, err := ui.Select("Tema", opts, 0, nil)
	if err != nil {
		t.Fatalf("Select con flechas CSI/SS3: %v", err)
	}
	if got != "tokyo" {
		t.Fatalf("Select = %q, esperaba tokyo", got)
	}

	// Esc solitario (HasPending=false) sí debe cancelar.
	out.Reset()
	rEsc := &mockPendingReader{Reader: bytes.NewReader([]byte{27}), pending: false}
	uiEsc := newTTYUI(rEsc, &out, "gomemory")
	if _, err := uiEsc.Select("Tema", opts, 0, nil); !errors.Is(err, ErrWizardCancelled) {
		t.Fatalf("esperaba ErrWizardCancelled para Esc solitario, obtuve %v", err)
	}
}
