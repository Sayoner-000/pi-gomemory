package installer

import (
	"bytes"
	"fmt"
	"os"
	"path/filepath"
)

// ApplyThinkingDefault deja hideThinkingBlock=true en settings.json de Pi para
// que cada sesión arranque con el razonamiento compacto (HCD-112). Pi guarda
// cada pulsación de Ctrl+T, así que una sola expansión dejaba false para
// siempre; el lanzador lo restablece antes de abrir Pi. No reescribe el
// archivo si ya vale true y conserva las demás claves.
func ApplyThinkingDefault(piAgentDir string) error {
	if err := os.MkdirAll(piAgentDir, 0o755); err != nil {
		return fmt.Errorf("crear %s: %w", piAgentDir, err)
	}
	settingsPath, err := configTarget(filepath.Join(piAgentDir, "settings.json"))
	if err != nil {
		return err
	}
	settings, err := readJSONObject(settingsPath)
	if err != nil {
		return err
	}
	if raw, ok := settings["hideThinkingBlock"]; ok && bytes.Equal(bytes.TrimSpace(raw), []byte("true")) {
		return nil
	}
	if err := setJSONField(settings, "hideThinkingBlock", true); err != nil {
		return err
	}
	return writeJSONObject(settingsPath, settings)
}
