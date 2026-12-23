package installer

import (
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
)

// tuiResources son las extensiones embebidas y la definición neutral de Splash.
var tuiResources = []struct{ source, destination string }{
	{"extensions/gomemory-glyphs.ts", "gomemory-glyphs.ts"},
	{"extensions/gomemory-status.ts", "gomemory-status.ts"},
	{"extensions/gomemory-splash.ts", "gomemory-splash.ts"},
	{"extensions/gomemory-banner.ts", "gomemory-banner.ts"},
	{"extensions/gomemory-herdr-theme.ts", "gomemory-herdr-theme.ts"},
	{"extensions/gomemory-plan.ts", "gomemory-plan.ts"},
	{"extensions/gomemory-plan-patterns.json", "gomemory-plan-patterns.json"},
	{"extensions/gomemory-tasks.ts", "gomemory-tasks.ts"},
	{"extensions/gomemory-publish.ts", "gomemory-publish.ts"}, // panel en vivo de publicación Git/GitHub/GitLab (HCD-137)
	{"extensions/gomemory-sidebar.ts", "gomemory-sidebar.ts"},
	{"extensions/gomemory-context.ts", "gomemory-context.ts"},           // contexto vivo de gomemory (HCD-045)
	{"extensions/gomemory-context-view.ts", "gomemory-context-view.ts"}, // /context nativo en Go (HCD-098)
	{"extensions/lib/gomemory-render.ts", "lib/gomemory-render.ts"},     // stdin para renderizadores Go (HCD-100)
	{"extensions/lib/gomemory-ui-prefs.ts", "lib/gomemory-ui-prefs.ts"}, // preferencias compartidas (HCD-128)
	{"extensions/lib/publish-classify.ts", "lib/publish-classify.ts"},   // clasificador del panel de publicación (HCD-140)
	{"extensions/lib/publish-remote.ts", "lib/publish-remote.ts"},       // estado gh/glab del panel de publicación (HCD-140)
	{"extensions/lib/hcd-fusion.ts", "lib/hcd-fusion.ts"},               // subetapa de fusión y regla ACR/ADM (HCD-151)
	{"extensions/gomemory-diff.ts", "gomemory-diff.ts"},                 // diffs estilo Claude Code en Go (HCD-098)
	{"extensions/gomemory-mermaid.ts", "gomemory-mermaid.ts"},           // dialectos Mermaid (HCD-098)
	{"extensions/gomemory-suggest.ts", "gomemory-suggest.ts"},           // sugerencia del siguiente comando (HCD-057)
	{"extensions/gomemory-compact.ts", "gomemory-compact.ts"},           // autocompactación a 200k tokens (HCD-113)
	{"extensions/gomemory-socratica.ts", "gomemory-socratica.ts"},       // ventana interactiva de Socrática (Paso 2 y Paso 4)
	{"config/splash.md", "gomemory-splash-prompt.md"},
}

// retiredResources son extensiones que instalaron versiones anteriores y ya no
// se distribuyen (HCD-085): /tdd y el workaround de pi-antigravity. Install y
// uninstall las retiran solo si siguen intactas según el manifiesto.
var retiredResources = []string{
	"gomemory-tdd.ts",
	"antigravity-prompt-guard.js",
}

// InstallTUIExtension instala las extensiones embebidas y la definición neutral de Splash.
func InstallTUIExtension(assets fs.FS, piAgentDir string) error {
	for _, resource := range tuiResources {
		data, err := fs.ReadFile(assets, resource.source)
		if err != nil {
			return fmt.Errorf("leer extensión embebida: %w", err)
		}

		dstFile := filepath.Join(piAgentDir, "extensions", resource.destination)
		if err := os.MkdirAll(filepath.Dir(dstFile), 0755); err != nil {
			return fmt.Errorf("crear dir de extensión en pi: %w", err)
		}

		if err := writeFileAtomic(dstFile, data, 0644); err != nil {
			return fmt.Errorf("escribir extensión %s: %w", dstFile, err)
		}
	}
	return nil
}

// RetireResources borra las extensiones retiradas cuyo contenido coincide con
// la huella del manifiesto anterior. Una copia editada, o sin huella que pruebe
// que la instaló pi-gomemory, se conserva con un aviso. Debe ejecutarse antes
// de WriteManifest, que ya no registra estos archivos.
func RetireResources(opts *Options, out io.Writer) error {
	m, err := ReadManifest(opts.HomeDir)
	if err != nil {
		fmt.Fprintf(out, "%s    ⚠ manifiesto ilegible; no se retiran extensiones antiguas: %v%s\n", ColorWarning, err, ColorReset)
		return nil
	}
	for _, name := range retiredResources {
		path := filepath.Join(opts.PiAgentDir, "extensions", name)
		data, err := os.ReadFile(path)
		if isAbsent(err) {
			continue
		}
		if err != nil {
			return fmt.Errorf("inspeccionar %s: %w", path, err)
		}
		want := ownedHash(m, path, nil)
		if want == "" || contentHash(data) != want {
			fmt.Fprintf(out, "%s    ⚠ %s ya no se distribuye y se editó o no consta en el manifiesto: se conserva; bórralo y haz /reload si no lo usas%s\n", ColorWarning, path, ColorReset)
			continue
		}
		if err := ownedFileUnchanged(path, want); err != nil {
			continue
		}
		if err := os.Remove(path); err != nil {
			return fmt.Errorf("retirar %s: %w", path, err)
		}
		fmt.Fprintf(out, "%s    ✓ retirada %s (ya no se distribuye)%s\n", ColorMuted, path, ColorReset)
	}
	return nil
}
