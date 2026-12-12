package installer

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"syscall"
	"time"
)

// Manifest registra lo que escribió install para que uninstall pueda
// demostrar la propiedad de cada archivo sea cual sea la versión del binario.
type Manifest struct {
	Version        string            `json:"version"`
	BinDir         string            `json:"bin_dir"`
	Theme          string            `json:"theme,omitempty"`
	FontsDir       string            `json:"fonts_dir,omitempty"`
	InstalledFonts []string          `json:"installed_fonts,omitempty"`
	Files          map[string]string `json:"files"` // ruta absoluta → SHA256
}

// ManifestPath devuelve ~/.pi-gomemory/manifest.json.
func ManifestPath(home string) string {
	return filepath.Join(home, ".pi-gomemory", "manifest.json")
}

// UninstalledMarkerPath devuelve la marca que deja uninstall y que detiene skills-sync.
func UninstalledMarkerPath(home string) string {
	return filepath.Join(home, ".pi-gomemory", "uninstalled")
}

// IsUninstalled indica si existe la marca de desinstalado.
func IsUninstalled(home string) bool {
	_, err := os.Lstat(UninstalledMarkerPath(home))
	return err == nil
}

// installedFilesForTheme enumera los archivos completos que escribe install.
func installedFilesForTheme(opts *Options, themeName string) []string {
	if themeName == "" {
		themeName = DefaultThemeName
	}
	files := []string{
		filepath.Join(opts.PiAgentDir, "themes", themeName+".json"),
		filepath.Join(opts.LocalBinDir, "pi-gomemory"),
	}
	for _, r := range tuiResources {
		files = append(files, filepath.Join(opts.PiAgentDir, "extensions", r.destination))
	}
	return files
}

// installedFiles enumera los archivos completos que escribe install (compatibilidad).
func installedFiles(opts *Options) []string {
	return installedFilesForTheme(opts, DefaultThemeName)
}

// WriteManifest registra el SHA256 de cada archivo instalado y el BIN_DIR usado.
func WriteManifest(opts *Options, version string) error {
	return WriteManifestWithMeta(opts, version, DefaultThemeName, "", nil)
}

// WriteManifestWithMeta registra en ~/.pi-gomemory/manifest.json el tema activo,
// las fuentes Nerd instaladas (acumulando las ya registradas en el mismo
// directorio) y el SHA256 de cada archivo instalado.
func WriteManifestWithMeta(opts *Options, version, themeName, fontsDir string, installedFonts []string) error {
	return writeManifestWithMeta(opts, os.Stdout, version, themeName, fontsDir, installedFonts)
}

// writeManifestWithMeta es WriteManifestWithMeta con la salida de los avisos inyectable.
func writeManifestWithMeta(opts *Options, out io.Writer, version, themeName, fontsDir string, installedFonts []string) error {
	if themeName == "" {
		themeName = DefaultThemeName
	}
	prev, err := ReadManifest(opts.HomeDir)
	if err != nil {
		// Un manifiesto ilegible no se sobrescribe en silencio (H-05, HCD-124):
		// se respalda junto al original y se avisa; si no se puede respaldar,
		// se aborta para no perder la huella de temas y fuentes anteriores.
		backup, berr := backupUnreadableManifest(opts.HomeDir)
		if berr != nil {
			return fmt.Errorf("manifiesto ilegible (%v) y no se pudo respaldar: %w", err, berr)
		}
		fmt.Fprintf(out, "%s    ⚠ manifiesto ilegible (%v); copia en %s y se escribe uno nuevo. Los temas y fuentes que registraba ya no constan como propios.%s\n", ColorWarning, err, backup, ColorReset)
		prev = nil
	}
	m := Manifest{
		Version: version,
		BinDir:  opts.LocalBinDir,
		Theme:   themeName,
		Files:   map[string]string{},
	}

	// Conservar las fuentes previamente registradas por pi-gomemory en el mismo directorio.
	seenFonts := map[string]bool{}
	var allFonts []string
	if prev != nil && len(prev.InstalledFonts) > 0 && (fontsDir == "" || prev.FontsDir == fontsDir) {
		if fontsDir == "" {
			fontsDir = prev.FontsDir
		}
		for _, f := range prev.InstalledFonts {
			if f != "" && !seenFonts[f] {
				seenFonts[f] = true
				allFonts = append(allFonts, f)
			}
		}
	}
	for _, f := range installedFonts {
		if f != "" && !seenFonts[f] {
			seenFonts[f] = true
			allFonts = append(allFonts, f)
		}
	}
	if len(allFonts) > 0 && fontsDir != "" {
		m.FontsDir = fontsDir
		m.InstalledFonts = allFonts
	}

	for _, p := range installedFilesForTheme(opts, themeName) {
		data, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		m.Files[p] = contentHash(data)
	}
	// También conservar registro de temas previos que siga habiendo en themes/.
	if prev != nil && prev.Theme != "" && prev.Theme != themeName {
		prevPath := filepath.Join(opts.PiAgentDir, "themes", prev.Theme+".json")
		if h, ok := prev.Files[prevPath]; ok {
			if data, err := os.ReadFile(prevPath); err == nil && contentHash(data) == h {
				m.Files[prevPath] = h
			}
		}
	}

	path := ManifestPath(opts.HomeDir)
	if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
		return fmt.Errorf("crear %s: %w", filepath.Dir(path), err)
	}
	return writeJSONObject(path, m)
}

// backupUnreadableManifest mueve manifest.json a manifest.json.corrupt-<marca
// UTC> en el mismo directorio y devuelve la ruta de la copia. Mueve la entrada
// tal cual (sin seguir enlaces) y no pisa una copia que ya exista.
func backupUnreadableManifest(home string) (string, error) {
	path := ManifestPath(home)
	backup := path + ".corrupt-" + time.Now().UTC().Format("20060102T150405.000000000Z")
	if _, err := os.Lstat(backup); err == nil {
		return "", fmt.Errorf("ya existe %s", backup)
	}
	if err := os.Rename(path, backup); err != nil {
		return "", err
	}
	return backup, nil
}

// ReadManifest lee el manifiesto; devuelve nil sin error si no existe.
func ReadManifest(home string) (*Manifest, error) {
	path := ManifestPath(home)
	f, err := os.OpenFile(path, os.O_RDONLY|syscall.O_NOFOLLOW|syscall.O_NONBLOCK, 0)
	if errors.Is(err, fs.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	st, err := f.Stat()
	if err != nil {
		return nil, errors.Join(err, f.Close())
	}
	if !st.Mode().IsRegular() {
		return nil, errors.Join(fmt.Errorf("%s no es un archivo regular", path), f.Close())
	}
	data, err := io.ReadAll(f)
	closeErr := f.Close()
	if err != nil {
		return nil, errors.Join(err, closeErr)
	}
	if closeErr != nil {
		return nil, closeErr
	}
	var m Manifest
	if err := json.Unmarshal(data, &m); err != nil {
		return nil, fmt.Errorf("%s no es JSON válido: %w", path, err)
	}
	return &m, nil
}
