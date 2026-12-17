package cli

import (
	"bytes"
	"io/fs"
	"os"
	"path/filepath"
	"testing"

	"pi-gomemory/pkg/installer"
)

func TestUIPrefsHelperInstalledAndManifested(t *testing.T) {
	const rel = "extensions/lib/gomemory-ui-prefs.ts"
	want, err := fs.ReadFile(EmbeddedAssets, rel)
	if err != nil {
		t.Fatal(err)
	}
	home := t.TempDir()
	opts := &installer.Options{HomeDir: home, PiAgentDir: filepath.Join(home, ".pi", "agent"), LocalBinDir: filepath.Join(home, "bin")}
	if err := installer.InstallTUIExtension(EmbeddedAssets, opts.PiAgentDir); err != nil {
		t.Fatal(err)
	}
	installed := filepath.Join(opts.PiAgentDir, rel)
	got, err := os.ReadFile(installed)
	if err != nil || !bytes.Equal(got, want) {
		t.Fatalf("helper no instalado desde el binario: %v", err)
	}
	if err := installer.WriteManifest(opts, "v1.42.0"); err != nil {
		t.Fatal(err)
	}
	m, err := installer.ReadManifest(home)
	if err != nil || m == nil || m.Files[installed] == "" {
		t.Fatalf("helper sin registrar en el manifiesto: %v", err)
	}
}
