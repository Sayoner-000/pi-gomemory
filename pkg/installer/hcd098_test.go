package installer

import (
	"os"
	"path/filepath"
	"testing"
)

// HCD-098 (C-08): las tres nuevas extensiones TUI quedan registradas en
// tuiResources, se instalan en ~/.pi/agent/extensions/ y entran en el manifiesto.
func TestHCD098ExtensionsInstalled(t *testing.T) {
	opts := sandbox(t)
	if err := InstallTUIExtension(repoAssets(t), opts.PiAgentDir); err != nil {
		t.Fatalf("InstallTUIExtension: %v", err)
	}
	want := []string{
		"gomemory-context-view.ts",
		filepath.Join("lib", "gomemory-render.ts"),
		"gomemory-diff.ts",
		"gomemory-mermaid.ts",
		"gomemory-status.ts",
	}
	for _, name := range want {
		p := filepath.Join(opts.PiAgentDir, "extensions", name)
		if info, err := os.Stat(p); err != nil || info.Size() == 0 {
			t.Fatalf("extensión %s ausente o vacía en %s: %v", name, p, err)
		}
	}
	files := installedFiles(opts)
	for _, name := range want {
		p := filepath.Join(opts.PiAgentDir, "extensions", name)
		found := false
		for _, f := range files {
			if f == p {
				found = true
				break
			}
		}
		if !found {
			t.Fatalf("extensión %s no registrada en installedFiles (manifiesto/uninstall)", name)
		}
	}
}
