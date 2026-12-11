package installer

import (
	"os"
	"path/filepath"
	"testing"
)

// HCD-113: la extensión de autocompactación se distribuye con las demás y
// entra en el manifiesto para que uninstall la retire.
func TestHCD113CompactExtension(t *testing.T) {
	opts := sandbox(t)
	if err := InstallTUIExtension(repoAssets(t), opts.PiAgentDir); err != nil {
		t.Fatalf("InstallTUIExtension: %v", err)
	}
	p := filepath.Join(opts.PiAgentDir, "extensions", "gomemory-compact.ts")
	if info, err := os.Stat(p); err != nil || info.Size() == 0 {
		t.Fatalf("gomemory-compact.ts ausente o vacía en %s: %v", p, err)
	}
	for _, f := range installedFiles(opts) {
		if f == p {
			return
		}
	}
	t.Fatalf("gomemory-compact.ts no registrada en installedFiles (manifiesto/uninstall)")
}
