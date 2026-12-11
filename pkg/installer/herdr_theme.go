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

// HerdrConfigPath devuelve la ruta por defecto de la configuración de herdr.
func HerdrConfigPath(homeDir string) string {
	return filepath.Join(homeDir, ".config", "herdr", "config.toml")
}

// HerdrThemeForPalette devuelve el nombre del tema equivalente en herdr cuando
// existe uno para la paleta de Pi indicada.
func HerdrThemeForPalette(piTheme string) (string, bool) {
	n := strings.ToLower(strings.TrimSpace(piTheme))
	got, ok := herdrThemeMap[n]
	return got, ok
}

// SyncHerdrTheme actualiza `[theme] name` en `~/.config/herdr/config.toml`
// cuando el archivo existe y herdr tiene un tema equivalente para piTheme.
// Devuelve el nombre del tema aplicado en herdr (o "" si no aplicaba cambio).
func SyncHerdrTheme(homeDir, piTheme string) (string, error) {
	herdrTheme, ok := HerdrThemeForPalette(piTheme)
	if !ok {
		return "", nil
	}
	cfgPath := HerdrConfigPath(homeDir)
	info, err := os.Stat(cfgPath)
	if errors.Is(err, fs.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("inspeccionar %s: %w", cfgPath, err)
	}
	target, err := configTarget(cfgPath)
	if err != nil {
		return "", err
	}
	raw, err := os.ReadFile(target)
	if err != nil {
		return "", fmt.Errorf("leer %s: %w", target, err)
	}
	updated := upsertHerdrThemeName(string(raw), herdrTheme)
	if updated == string(raw) {
		return herdrTheme, nil
	}
	mode := info.Mode().Perm()
	if mode == 0 {
		mode = 0644
	}
	if err := writeFileAtomic(target, []byte(updated), mode); err != nil {
		return "", fmt.Errorf("escribir %s: %w", target, err)
	}
	return herdrTheme, nil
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
