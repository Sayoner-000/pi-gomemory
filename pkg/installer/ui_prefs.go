package installer

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

// GlyphStyle controla si las extensiones de Pi usan iconos Nerd Font o Unicode puro.
type GlyphStyle string

const (
	GlyphAuto    GlyphStyle = "auto"
	GlyphNerd    GlyphStyle = "nerd"
	GlyphUnicode GlyphStyle = "unicode"
)

// ValidGlyphStyle informa si el valor corresponde a un estilo de glifos soportado.
func ValidGlyphStyle(s string) bool {
	switch GlyphStyle(strings.ToLower(strings.TrimSpace(s))) {
	case GlyphAuto, GlyphNerd, GlyphUnicode:
		return true
	default:
		return false
	}
}

// HeaderStyle controla la variante visual de la cabecera de pi-gomemory en Pi.
type HeaderStyle string

const (
	HeaderMascot  HeaderStyle = "mascot"
	HeaderBlock   HeaderStyle = "block"
	HeaderSignal  HeaderStyle = "signal"
	HeaderMinimal HeaderStyle = "minimal"
)

// ValidHeaderStyle informa si el valor corresponde a una variante de cabecera soportada.
func ValidHeaderStyle(s string) bool {
	switch HeaderStyle(strings.ToLower(strings.TrimSpace(s))) {
	case HeaderMascot, HeaderBlock, HeaderSignal, HeaderMinimal:
		return true
	default:
		return false
	}
}

// UIPrefs persiste las preferencias visuales elegidas en el asistente o por CLI
// en ~/.pi-gomemory/ui.json para precargarlas en `install` y `update`, y para
// que las extensiones de Pi conozcan el estilo de glifos y cabecera activos.
type UIPrefs struct {
	Theme        string      `json:"theme"`
	GlyphStyle   GlyphStyle  `json:"glyph_style"`
	InstallFonts bool        `json:"install_fonts"`
	HeaderStyle  HeaderStyle `json:"header_style,omitempty"`
}

// DefaultUIPrefs devuelve las preferencias visuales por defecto.
func DefaultUIPrefs() UIPrefs {
	return UIPrefs{
		Theme:        DefaultThemeName,
		GlyphStyle:   GlyphAuto,
		InstallFonts: true,
		HeaderStyle:  HeaderMascot,
	}
}

// Normalize rellena campos vacíos con sus valores por defecto y normaliza minúsculas.
func (p *UIPrefs) Normalize() {
	t := strings.ToLower(strings.TrimSpace(p.Theme))
	if t == "" || !ValidPalette(t) {
		t = DefaultThemeName
	}
	p.Theme = t

	g := GlyphStyle(strings.ToLower(strings.TrimSpace(string(p.GlyphStyle))))
	if !ValidGlyphStyle(string(g)) {
		g = GlyphAuto
	}
	p.GlyphStyle = g

	h := HeaderStyle(strings.ToLower(strings.TrimSpace(string(p.HeaderStyle))))
	if !ValidHeaderStyle(string(h)) {
		h = HeaderMascot
	}
	p.HeaderStyle = h
}

// UIPrefsPath devuelve ~/.pi-gomemory/ui.json.
func UIPrefsPath(homeDir string) string {
	return filepath.Join(homeDir, ".pi-gomemory", "ui.json")
}

// ReadUIPrefs lee ~/.pi-gomemory/ui.json. Si no existe, devuelve los valores
// por defecto sin error. Si el archivo está corrupto o es un enlace inválido,
// devuelve error para no sobrescribir una configuración ilegible.
func ReadUIPrefs(homeDir string) (UIPrefs, error) {
	prefs := DefaultUIPrefs()
	target, err := configTarget(UIPrefsPath(homeDir))
	if err != nil {
		return prefs, err
	}
	data, err := os.ReadFile(target)
	if errors.Is(err, fs.ErrNotExist) || (err == nil && len(data) == 0) {
		return prefs, nil
	}
	if err != nil {
		return prefs, fmt.Errorf("leer %s: %w", target, err)
	}
	// Usamos un struct auxiliar con puntero para distinguir ausencia de false en install_fonts.
	var raw struct {
		Theme        string      `json:"theme"`
		GlyphStyle   GlyphStyle  `json:"glyph_style"`
		InstallFonts *bool       `json:"install_fonts"`
		HeaderStyle  HeaderStyle `json:"header_style"`
	}
	if err := json.Unmarshal(data, &raw); err != nil {
		return prefs, fmt.Errorf("%s no es JSON válido: %w", target, err)
	}
	if raw.Theme != "" {
		prefs.Theme = raw.Theme
	}
	if raw.GlyphStyle != "" {
		prefs.GlyphStyle = raw.GlyphStyle
	}
	if raw.InstallFonts != nil {
		prefs.InstallFonts = *raw.InstallFonts
	}
	if raw.HeaderStyle != "" {
		prefs.HeaderStyle = raw.HeaderStyle
	}
	prefs.Normalize()
	return prefs, nil
}

// WriteUIPrefs guarda las preferencias visuales de forma atómica en ~/.pi-gomemory/ui.json.
func WriteUIPrefs(homeDir string, prefs UIPrefs) error {
	prefs.Normalize()
	target, err := configTarget(UIPrefsPath(homeDir))
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(target), 0755); err != nil {
		return fmt.Errorf("crear directorio de preferencias UI: %w", err)
	}
	if err := writeJSONObject(target, prefs); err != nil {
		return fmt.Errorf("guardar preferencias UI: %w", err)
	}
	return nil
}
