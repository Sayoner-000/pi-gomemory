package installer

import (
	"os"
	"path/filepath"
	"testing"
)

// HCD-137 tarea 5: gomemory-publish.ts se instala con las demás extensiones y
// figura en el manifiesto, que es lo que uninstall retira.
func TestHCD137Install(t *testing.T) {
	opts := sandbox(t)
	if err := InstallTUIExtension(repoAssets(t), opts.PiAgentDir); err != nil {
		t.Fatal(err)
	}
	dst := filepath.Join(opts.PiAgentDir, "extensions", "gomemory-publish.ts")
	if _, err := os.Stat(dst); err != nil || readFile(t, dst) != readAsset(t, "extensions/gomemory-publish.ts") {
		t.Fatalf("gomemory-publish.ts no se instala o difiere del embebido: %v", err)
	}
	found := false
	for _, f := range installedFiles(opts) {
		found = found || f == dst
	}
	if !found {
		t.Fatal("gomemory-publish.ts no figura en el manifiesto: uninstall no lo retiraría")
	}
}
