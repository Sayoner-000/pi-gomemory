package installer

import (
	"os"
	"path/filepath"
	"testing"
)

// HCD-140 tarea 5: los módulos que gomemory-publish.ts importa de lib/ se
// instalan idénticos al embebido y figuran en el manifiesto; sin ellos la
// extensión fallaría al cargar y uninstall no los retiraría.
func TestHCD140PublishLibInstall(t *testing.T) {
	opts := sandbox(t)
	if err := InstallTUIExtension(repoAssets(t), opts.PiAgentDir); err != nil {
		t.Fatal(err)
	}
	manifest := map[string]bool{}
	for _, f := range installedFiles(opts) {
		manifest[f] = true
	}
	for _, name := range []string{"publish-classify.ts", "publish-remote.ts"} {
		dst := filepath.Join(opts.PiAgentDir, "extensions", "lib", name)
		if _, err := os.Stat(dst); err != nil || readFile(t, dst) != readAsset(t, "extensions/lib/"+name) {
			t.Fatalf("lib/%s no se instala o difiere del embebido: %v", name, err)
		}
		if !manifest[dst] {
			t.Fatalf("lib/%s no figura en el manifiesto: uninstall no lo retiraría", name)
		}
	}
}
