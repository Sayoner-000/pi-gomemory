package installer

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

const piThemeSchemaURL = "https://raw.githubusercontent.com/earendil-works/pi/main/packages/coding-agent/src/modes/interactive/theme/theme-schema.json"

type piThemeDoc struct {
	Schema     string            `json:"$schema"`
	Name       string            `json:"name"`
	Appearance string            `json:"appearance"`
	Vars       map[string]string `json:"vars"`
	Colors     map[string]string `json:"colors"`
	Export     map[string]string `json:"export"`
}

// PiThemeJSON genera el documento JSON de tema de Pi para cualquiera de las
// paletas integradas, respetando el esquema oficial de Pi.
func PiThemeJSON(name string) ([]byte, error) {
	n := strings.ToLower(strings.TrimSpace(name))
	if n == "" {
		n = DefaultThemeName
	}
	p, err := ResolvePalette(n)
	if err != nil {
		return nil, err
	}
	doc := piThemeDoc{
		Schema:     piThemeSchemaURL,
		Name:       n,
		Appearance: "dark",
		Vars: map[string]string{
			"abismo":    p.Abismo,
			"brillo":    p.Accent,
			"cian":      p.Cian,
			"azur":      p.Azur,
			"indigo":    p.LilaBg,
			"violeta":   p.Violeta,
			"lila":      p.Lila,
			"text":      p.Text,
			"muted":     p.Muted,
			"dim":       p.Dim,
			"selection": p.PanelHi,
			"warning":   p.Warning,
			"error":     p.Error,
			"cardBg":    p.Panel,
			"panelBg":   p.Panel,
		},
		Colors: map[string]string{
			"accent":             "brillo",
			"border":             "azur",
			"borderAccent":       "brillo",
			"borderMuted":        "selection",
			"success":            "brillo",
			"error":              "error",
			"warning":            "warning",
			"muted":              "muted",
			"dim":                "dim",
			"text":               "text",
			"thinkingText":       "muted",
			"selectedBg":         "selection",
			"scrollbarTrack":     p.Abismo,
			"scrollbarThumb":     "dim",
			"searchMatchBg":      "selection",
			"searchMatchText":    "brillo",
			"userMessageBg":      "panelBg",
			"userMessageText":    "text",
			"customMessageBg":    p.LilaBg,
			"customMessageText":  "muted",
			"customMessageLabel": "lila",
			"toolPendingBg":      "panelBg",
			"toolSuccessBg":      p.Panel,
			"toolErrorBg":        p.ErrBg,
			"toolTitle":          "text",
			"toolOutput":         "muted",
			"mdHeading":          "brillo",
			"mdLink":             "azur",
			"mdLinkUrl":          "muted",
			"mdCode":             "lila",
			"mdCodeBlock":        "brillo",
			"mdCodeBlockBorder":  "selection",
			"mdQuote":            "muted",
			"mdQuoteBorder":      "azur",
			"mdHr":               "selection",
			"mdListBullet":       "cian",
			"toolDiffAdded":      "brillo",
			"toolDiffRemoved":    "error",
			"toolDiffContext":    "muted",
			"syntaxComment":      "dim",
			"syntaxKeyword":      "azur",
			"syntaxFunction":     "brillo",
			"syntaxVariable":     "cian",
			"syntaxString":       "warning",
			"syntaxNumber":       "brillo",
			"syntaxType":         "lila",
			"syntaxOperator":     "cian",
			"syntaxPunctuation":  "muted",
			// Escala de esfuerzo (Shift+Tab) con los tonos del tema: sube hasta el
			// accent y deja lila como pico de xhigh, no a mitad de escala.
			"thinkingOff":        "dim",
			"thinkingMinimal":    "muted",
			"thinkingLow":        "azur",
			"thinkingMedium":     "cian",
			"thinkingHigh":       "brillo",
			"thinkingXhigh":      "lila",
			"thinkingMax":        "warning",
			"bashMode":           "cian",
		},
		Export: map[string]string{
			"pageBg": p.Abismo,
			"cardBg": p.Panel,
			"infoBg": p.PanelHi,
		},
	}
	data, err := json.MarshalIndent(doc, "", "  ")
	if err != nil {
		return nil, fmt.Errorf("serializar tema %s: %w", n, err)
	}
	return append(data, '\n'), nil
}

// InstallTheme copia el tema embebido themes/gomemory.json a
// ~/.pi/agent/themes/ y lo activa en ~/.pi/agent/settings.json.
func InstallTheme(assets fs.FS, piAgentDir string) error {
	return InstallThemeByName(assets, piAgentDir, DefaultThemeName)
}

// InstallThemeByName instala el tema elegido en ~/.pi/agent/themes/<name>.json
// y lo activa en ~/.pi/agent/settings.json. Para "gomemory" usa el archivo
// embebido themes/gomemory.json; para el resto de paletas curadas genera el
// documento de tema de Pi.
func InstallThemeByName(assets fs.FS, piAgentDir, themeName string) error {
	name := strings.ToLower(strings.TrimSpace(themeName))
	if name == "" {
		name = DefaultThemeName
	}

	var data []byte
	var err error
	if name == DefaultThemeName {
		data, err = fs.ReadFile(assets, "themes/gomemory.json")
		if err != nil {
			return fmt.Errorf("leer tema embebido: %w", err)
		}
	} else {
		data, err = PiThemeJSON(name)
		if err != nil {
			return err
		}
	}

	themesDir := filepath.Join(piAgentDir, "themes")
	if err := os.MkdirAll(themesDir, 0755); err != nil {
		return fmt.Errorf("crear dir themes en pi: %w", err)
	}
	if err := writeFileAtomic(filepath.Join(themesDir, name+".json"), data, 0644); err != nil {
		return fmt.Errorf("escribir tema: %w", err)
	}

	settingsPath, err := configTarget(filepath.Join(piAgentDir, "settings.json"))
	if err != nil {
		return err
	}
	settings, err := readJSONObject(settingsPath)
	if err != nil {
		return err
	}
	if err := setJSONField(settings, "theme", name); err != nil {
		return err
	}
	// HCD-066 (1A): activar Ctrl+T (hideThinkingBlock) por defecto sin pisar
	// una elección previa explícita de la persona en settings.json.
	if _, exists := settings["hideThinkingBlock"]; !exists {
		if err := setJSONField(settings, "hideThinkingBlock", true); err != nil {
			return err
		}
	}
	// Pi conserva el header, pero omite el listado de recursos. --verbose
	// muestra el detalle y una preferencia escrita por la persona prevalece.
	if _, exists := settings["quietStartup"]; !exists {
		if err := setJSONField(settings, "quietStartup", "header"); err != nil {
			return err
		}
	}
	return writeJSONObject(settingsPath, settings)
}
