package installer

import (
	"os"
	"path/filepath"
	"testing"
)

// HCD-151 tarea 8: gomemory-status, gomemory-tasks y gomemory-context importan
// lib/hcd-fusion.ts; se instala idéntico al embebido y figura en el manifiesto.
// Sin él las tres extensiones fallarían al cargar y uninstall no lo retiraría.
func TestHCD151FusionLibInstall(t *testing.T) {
	opts := sandbox(t)
	if err := InstallTUIExtension(repoAssets(t), opts.PiAgentDir); err != nil {
		t.Fatal(err)
	}
	manifest := map[string]bool{}
	for _, f := range installedFiles(opts) {
		manifest[f] = true
	}
	dst := filepath.Join(opts.PiAgentDir, "extensions", "lib", "hcd-fusion.ts")
	if _, err := os.Stat(dst); err != nil || readFile(t, dst) != readAsset(t, "extensions/lib/hcd-fusion.ts") {
		t.Fatalf("lib/hcd-fusion.ts no se instala o difiere del embebido: %v", err)
	}
	if !manifest[dst] {
		t.Fatal("lib/hcd-fusion.ts no figura en el manifiesto: uninstall no lo retiraría")
	}
}
