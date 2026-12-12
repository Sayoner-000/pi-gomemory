package installer

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

// herdrThemeMap relaciona paletas curadas de pi-gomemory con sus temas
// integrados equivalentes en herdr (herdr --default-config).
var herdrThemeMap = map[string]string{
	"tokyo":      "tokyo-night",
	"nord":       "nord",
	"catppuccin": "catppuccin",
	"rosepine":   "rose-pine",
	"dracula":    "dracula",
}

// HerdrConfigPath respeta la ruta explícita de Herdr o usa su ruta por defecto.
func HerdrConfigPath(homeDir string) string {
	if path := os.Getenv("HERDR_CONFIG_PATH"); path != "" {
		return path
	}
	return filepath.Join(homeDir, ".config", "herdr", "config.toml")
}

// HerdrThemeForPalette devuelve el nombre del tema equivalente en herdr cuando
// existe uno para la paleta de Pi indicada.
func HerdrThemeForPalette(piTheme string) (string, bool) {
	n := strings.ToLower(strings.TrimSpace(piTheme))
	got, ok := herdrThemeMap[n]
	return got, ok
}

// HerdrThemeUpdate describe el cambio en disco, no la apariencia del cliente.
type HerdrThemeUpdate struct {
	Path    string
	Name    string
	Changed bool
	Skipped string
}

// SyncHerdrTheme conserva la sincronización por nombre de HCD-114.
func SyncHerdrTheme(homeDir, piTheme string) (string, error) {
	result, err := SyncHerdrThemeSelection(homeDir, piTheme, false)
	if err != nil || result.Skipped != "" {
		return "", err
	}
	return result.Name, nil
}

// SyncHerdrThemeSelection guarda una equivalencia nativa o, con permiso
// explícito, los colores curados de la interfaz sin cambiar el tema base.
func SyncHerdrThemeSelection(homeDir, piTheme string, custom bool) (HerdrThemeUpdate, error) {
	result := HerdrThemeUpdate{Path: HerdrConfigPath(homeDir), Name: piTheme}
	var palette Palette
	if custom {
		var err error
		palette, err = ResolvePalette(piTheme)
		if err != nil {
			return result, err
		}
	} else {
		var ok bool
		result.Name, ok = HerdrThemeForPalette(piTheme)
		if !ok {
			result.Skipped = "no hay tema nativo equivalente; usa --sync-herdr para alinear la interfaz"
			return result, nil
		}
	}

	info, err := os.Stat(result.Path)
	if errors.Is(err, fs.ErrNotExist) {
		result.Skipped = "no existe la configuración de Herdr"
		return result, nil
	}
	if err != nil {
		return result, fmt.Errorf("inspeccionar %s: %w", result.Path, err)
	}
	target, err := configTarget(result.Path)
	if err != nil {
		return result, err
	}
	raw, err := os.ReadFile(target)
	if err != nil {
		return result, fmt.Errorf("leer %s: %w", target, err)
	}
	updated, reason := updateHerdrTheme(string(raw), result.Name, palette, custom)
	result.Skipped = reason
	if reason != "" || updated == string(raw) {
		return result, nil
	}
	if err := writeFileAtomic(target, []byte(updated), info.Mode().Perm()); err != nil {
		return result, fmt.Errorf("escribir %s: %w", target, err)
	}
	result.Changed = true
	return result, nil
}

// upsertHerdrThemeName reemplaza o inserta `name = "<theme>"` dentro de la
// sección `[theme]` de un TOML de herdr, conservando comentarios y demás claves.
func upsertHerdrThemeName(content, theme string) string {
	eol := "\n"
	if strings.Contains(content, "\r\n") {
		eol = "\r\n"
	}
	normalized := strings.ReplaceAll(content, "\r\n", "\n")
	hasTrailingNL := strings.HasSuffix(normalized, "\n")
	lines := strings.Split(strings.TrimSuffix(normalized, "\n"), "\n")
	if normalized == "" {
		lines = nil
	}

	newLine := fmt.Sprintf("name = %q", theme)
	themeHeaderIdx := -1
	inTheme := false
	replaced := false

	for i, line := range lines {
		trimmed := strings.TrimSpace(line)
		if strings.HasPrefix(trimmed, "[") && !strings.HasPrefix(trimmed, "[[") {
			// Cabecera de tabla TOML (p. ej. [theme], [theme.custom], [ui]).
			sec := trimmed
			if hash := strings.IndexByte(sec, '#'); hash >= 0 {
				sec = strings.TrimSpace(sec[:hash])
			}
			if sec == "[theme]" {
				themeHeaderIdx = i
				inTheme = true
				continue
			}
			if inTheme {
				inTheme = false
			}
			continue
		}
		if strings.HasPrefix(trimmed, "[[") {
			inTheme = false
			continue
		}
		if !inTheme || trimmed == "" || strings.HasPrefix(trimmed, "#") {
			continue
		}
		if key, _, hasEq := strings.Cut(trimmed, "="); hasEq && strings.TrimSpace(key) == "name" {
			lines[i] = newLine
			replaced = true
			break
		}
	}

	if !replaced {
		if themeHeaderIdx >= 0 {
			// Insertar justo debajo de [theme].
			insertAt := themeHeaderIdx + 1
			lines = append(lines, "")
			copy(lines[insertAt+1:], lines[insertAt:])
			lines[insertAt] = newLine
		} else {
			if len(lines) > 0 && strings.TrimSpace(lines[len(lines)-1]) != "" {
				lines = append(lines, "")
			}
			lines = append(lines, "[theme]", newLine)
		}
	}

	out := strings.Join(lines, eol)
	if hasTrailingNL || len(lines) > 0 {
		out += eol
	}
	return out
}
