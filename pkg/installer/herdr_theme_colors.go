package installer

import (
	"fmt"
	"regexp"
	"strings"
)

const herdrManagedColor = " # pi-gomemory: "

var herdrSimpleKey = regexp.MustCompile(`^(?:[A-Za-z0-9_-]+|"[A-Za-z0-9_-]+"|'[A-Za-z0-9_-]+')$`)
var herdrManagedHex = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)
var herdrCompactKey = strings.NewReplacer(" ", "", "\t", "", `"`, "", "'", "")

// updateHerdrTheme edits only canonical Herdr tables. Fail closed if an
// alternate TOML form could alias a managed key or table.
func updateHerdrTheme(content, name string, p Palette, custom bool) (string, string) {
	const unsupported = "la sintaxis de la configuración no permite una actualización segura"
	eol := "\n"
	if strings.Contains(content, "\r\n") {
		eol = "\r\n"
	}
	normal := strings.ReplaceAll(content, "\r\n", "\n")
	if strings.HasPrefix(normal, "\uFEFF") || strings.Contains(normal, "\r") || (eol == "\r\n" && strings.Contains(strings.ReplaceAll(content, "\r\n", ""), "\n")) {
		return content, unsupported
	}
	lines := strings.Split(strings.TrimSuffix(normal, "\n"), "\n")
	if normal == "" {
		lines = nil
	}
	section, insertAt, arrays := "", -1, 0
	tables, keys := map[string]bool{}, map[string]int{}
	for i, line := range lines {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		if strings.Contains(line, `"""`) || strings.Contains(line, "'''") {
			return content, unsupported
		}
		if arrays > 0 {
			arrays += herdrArrayDelta(line)
			continue
		}
		if strings.HasPrefix(line, "[") {
			header, _, _ := strings.Cut(line, "#")
			section = strings.TrimSpace(header)
			compact := strings.Trim(herdrCompactKey.Replace(section), "[]")
			if strings.Contains(section, `\`) || compact == "theme" || strings.HasPrefix(compact, "theme.") {
				switch section {
				case "[theme]", "[theme.custom]", "[theme.custom.light]", "[theme.custom.dark]":
					if tables[section] {
						return content, unsupported
					}
					tables[section] = true
					if section == "[theme.custom]" {
						insertAt = i + 1
					}
				default:
					return content, unsupported
				}
			}
			continue
		}
		key, value, assignment := strings.Cut(line, "=")
		if !assignment {
			continue
		}
		arrays = herdrArrayDelta(value)
		key = strings.TrimSpace(key)
		compact := herdrCompactKey.Replace(key)
		if section == "" && (compact == "theme" || strings.HasPrefix(compact, "theme.") || strings.Contains(key, `\`)) {
			return content, unsupported
		}
		switch section {
		case "[theme]", "[theme.custom]":
			if !herdrSimpleKey.MatchString(key) || (section == "[theme]" && compact == "custom") {
				return content, unsupported
			}
		}
		if section == "[theme]" && compact == "auto_switch" {
			value, _, _ = strings.Cut(value, "#")
			if strings.TrimSpace(value) != "false" {
				return content, "Herdr tiene activada la apariencia automática; se conserva su configuración"
			}
		}
		if section == "[theme]" && compact == "name" && key != "name" && !custom {
			return content, unsupported
		}
		if section == "[theme.custom]" {
			if _, duplicate := keys[compact]; duplicate {
				return content, unsupported
			}
			keys[compact] = i
			if !custom && strings.Contains(line, herdrManagedColor) {
				return content, "ya hay colores gestionados; usa --sync-herdr para actualizarlos"
			}
		}
	}
	if arrays != 0 {
		return content, unsupported
	}
	if !custom {
		return upsertHerdrThemeName(content, name), ""
	}

	// No gestionamos panel_bg ni la paleta ANSI del panel (HCD-107 / HCD-115).
	// Cubrimos los 18 tokens de UI de Herdr v0.9.5 para que `name = "terminal"`
	// no herede colores ANSI del emulador en sidebar, pestañas o bordes.
	// Los roles de apariencia específica que existan siguen superponiéndose a estos.
	roles := []struct{ key, hex string }{
		{"accent", p.Accent},
		{"text", p.Text},
		{"subtext0", p.Muted},
		{"overlay1", p.Muted},
		{"overlay0", p.Dim},
		{"sidebar_bg", p.Abismo},
		{"surface_dim", p.Abismo},
		{"surface0", p.Panel},
		{"surface1", p.PanelHi},
		{"active_row_bg", p.Panel},
		{"selection_bg", p.PanelHi},
		{"mauve", p.Lila},
		{"blue", p.Azur},
		{"teal", p.Cian},
		{"green", p.Accent},
		{"yellow", p.Warning},
		{"peach", p.Cian},
		{"red", p.Error},
	}
	var added []string
	changed := false
	for _, role := range roles {
		generated := fmt.Sprintf("%s = %q%s%s", role.key, role.hex, herdrManagedColor, role.hex)
		if i, ok := keys[role.key]; ok {
			// Si alguien editó el valor o retiró la marca, el color es suyo.
			old, hex, marked := strings.Cut(lines[i], herdrManagedColor)
			if marked && herdrManagedHex.MatchString(hex) && old == fmt.Sprintf("%s = %q", role.key, hex) && lines[i] != generated {
				lines[i], changed = generated, true
			}
		} else {
			added = append(added, generated)
		}
	}
	if len(added) > 0 {
		if insertAt < 0 {
			if len(lines) > 0 && lines[len(lines)-1] != "" {
				lines = append(lines, "")
			}
			lines = append(lines, "[theme.custom]")
			insertAt = len(lines)
		}
		tail := append([]string(nil), lines[insertAt:]...)
		lines = append(append(lines[:insertAt], added...), tail...)
		changed = true
	}
	if !changed {
		return content, ""
	}
	return strings.Join(lines, eol) + eol, ""
}

// herdrArrayDelta prevents a line inside a multiline array from being read
// as a table header. Triple-quoted strings are rejected before this scan.
func herdrArrayDelta(line string) int {
	var quote byte
	depth := 0
	for i := 0; i < len(line); i++ {
		ch := line[i]
		if quote != 0 {
			if quote == '"' && ch == '\\' {
				i++
			} else if ch == quote {
				quote = 0
			}
			continue
		}
		switch ch {
		case '"', '\'':
			quote = ch
		case '#':
			return depth
		case '[':
			depth++
		case ']':
			depth--
		}
	}
	return depth
}
