package installer

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSidebarExtension(t *testing.T) {
	t.Parallel()

	s := readAsset(t, "extensions/gomemory-sidebar.ts")
	for _, want := range []string{
		"gomemory-sidebar", `registerCommand("sidebar"`,
		"MCP", "Configured",
		"top-right", "visible: (w)",
	} {
		if !strings.Contains(s, want) {
			t.Errorf("gomemory-sidebar.ts no contiene %q", want)
		}
	}
	// La sección Context se retiró: repetía tokens, % y gasto del pie de Pi.
	for _, gone := range []string{`row(theme.style("Context"`, "% used", "spent"} {
		if strings.Contains(s, gone) {
			t.Errorf("gomemory-sidebar.ts no debe contener %q", gone)
		}
	}
}

func TestSidebarExtensionInstalled(t *testing.T) {
	opts := sandbox(t)
	if err := InstallTUIExtension(repoAssets(t), opts.PiAgentDir); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(opts.PiAgentDir, "extensions", "gomemory-sidebar.ts")); err != nil {
		t.Fatal("gomemory-sidebar.ts no se instala")
	}
}
