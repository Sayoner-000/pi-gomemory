package installer

import (
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
)

// InstallTheme copia el tema embebido themes/gomemory.json a
// ~/.pi/agent/themes/ y lo activa en ~/.pi/agent/settings.json.
func InstallTheme(assets fs.FS, piAgentDir string) error {
	data, err := fs.ReadFile(assets, "themes/gomemory.json")
	if err != nil {
		return fmt.Errorf("leer tema embebido: %w", err)
	}

	themesDir := filepath.Join(piAgentDir, "themes")
	if err := os.MkdirAll(themesDir, 0755); err != nil {
		return fmt.Errorf("crear dir themes en pi: %w", err)
	}
	if err := writeFileAtomic(filepath.Join(themesDir, "gomemory.json"), data, 0644); err != nil {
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
	if err := setJSONField(settings, "theme", "gomemory"); err != nil {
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
