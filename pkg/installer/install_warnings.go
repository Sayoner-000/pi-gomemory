package installer

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
)

// InstallFromUpdateEnv distingue la reinstalación que lanza update, aun si no hay manifiesto.
const InstallFromUpdateEnv = "PI_GOMEMORY_FROM_UPDATE"

func isFreshInstall(home string) bool {
	if os.Getenv(InstallFromUpdateEnv) == "1" {
		return false
	}
	for _, path := range []string{ManifestPath(home), UninstalledMarkerPath(home)} {
		if _, err := os.Lstat(path); !errors.Is(err, fs.ErrNotExist) {
			return false
		}
	}
	return true
}

func printAnthropicInstallNote(piAgentDir string) {
	fmt.Println("  Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.")
	fmt.Println("  Gestiona el uso extra en https://claude.ai/settings/usage")
	changed, err := setAnthropicWarningDefault(piAgentDir)
	if err != nil {
		fmt.Fprintf(os.Stderr, "  No se pudo configurar el aviso de arranque de Anthropic: %v\n", err)
	} else if changed {
		fmt.Println("  Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.")
	}
}

func setAnthropicWarningDefault(piAgentDir string) (bool, error) {
	path, err := configTarget(filepath.Join(piAgentDir, "settings.json"))
	if err != nil {
		return false, err
	}
	settings, err := readJSONObject(path)
	if err != nil {
		return false, err
	}

	warnings := make(map[string]json.RawMessage)
	if raw, ok := settings["warnings"]; ok {
		if err := json.Unmarshal(raw, &warnings); err != nil || warnings == nil {
			return false, nil // No sustituir una configuración de formato desconocido.
		}
	}
	const key = "anthropicExtraUsage"
	if _, ok := warnings[key]; ok {
		return false, nil
	}
	warnings[key] = json.RawMessage("false")
	if err := setJSONField(settings, "warnings", warnings); err != nil {
		return false, err
	}
	if err := writeJSONObject(path, settings); err != nil {
		return false, err
	}
	return true, nil
}
