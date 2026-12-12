package installer

import (
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

// HCD-101: contraste de las 9 paletas sobre todos los fondos donde pinta la TUI.
// Fondos: abismo (chat), panel (input, mensajes de usuario, herramientas),
// panel_hi (selección), lila_bg (mensajes propios) y err_bg (herramientas con error).
func TestHCD101PaletteContrast(t *testing.T) {
	for _, pr := range PalettePresets() {
		p := pr.Palette
		if warns := CheckPaletteContrast(p); len(warns) > 0 {
			t.Errorf("paleta %s: %v", pr.Name, warns)
		}
		// dim es solo para separadores y números de línea: ≥3:1 en los 5 fondos.
		for _, bg := range []string{"abismo", "panel", "panel_hi", "lila_bg", "err_bg"} {
			if r := ContrastRatio(p.Dim, p.Color(bg)); r < 3.0 {
				t.Errorf("paleta %s: dim %s sobre %s = %.2f:1 (< 3:1)", pr.Name, p.Dim, bg, r)
			}
		}
		// Roles de texto (azur incluido: enlaces, keywords y bordes) ≥4.5:1 sobre abismo y panel.
		for _, role := range []string{"text", "muted", "accent", "cian", "azur", "lila", "warning", "error"} {
			for _, bg := range []string{"abismo", "panel"} {
				if r := ContrastRatio(p.Color(role), p.Color(bg)); r < 4.5 {
					t.Errorf("paleta %s: %s %s sobre %s = %.2f:1 (< 4.5:1)", pr.Name, role, p.Color(role), bg, r)
				}
			}
		}
		// dim debe seguir por debajo de muted para conservar la jerarquía.
		if ContrastRatio(p.Dim, p.Abismo) >= ContrastRatio(p.Muted, p.Abismo) {
			t.Errorf("paleta %s: dim no queda por debajo de muted", pr.Name)
		}
	}
}

// El tema embebido themes/gomemory.json debe usar los mismos roles que la paleta gomemory.
func TestHCD101EmbeddedThemeMatchesPalette(t *testing.T) {
	_, file, _, _ := runtime.Caller(0)
	raw, err := os.ReadFile(filepath.Join(filepath.Dir(file), "..", "..", "themes", "gomemory.json"))
	if err != nil {
		t.Fatalf("leer themes/gomemory.json: %v", err)
	}
	var doc struct {
		Vars map[string]string `json:"vars"`
	}
	if err := json.Unmarshal(raw, &doc); err != nil {
		t.Fatalf("JSON inválido: %v", err)
	}
	p, _ := ResolvePalette("gomemory")
	want := map[string]string{"dim": p.Dim, "azur": p.Azur, "muted": p.Muted, "text": p.Text, "error": p.Error}
	for k, v := range want {
		if doc.Vars[k] != v {
			t.Errorf("themes/gomemory.json vars.%s = %s; la paleta gomemory usa %s", k, doc.Vars[k], v)
		}
	}
}
