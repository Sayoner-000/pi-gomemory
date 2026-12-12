package installer

import (
	"bytes"
	"compress/gzip"
	"context"
	"embed"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

//go:embed fonts_assets/*.ttf.gz
var embeddedFonts embed.FS

// BundledFont describe una fuente Nerd Font embebida en el binario.
type BundledFont struct {
	Name        string
	Family      string
	FileName    string
	Asset       string
	Description string
}

// FontInstallResult resume el resultado de instalar las Nerd Fonts embebidas.
type FontInstallResult struct {
	Dir            string
	Installed      []string
	AlreadyPresent []string
	CacheRefreshed bool
}

var bundledFonts = []BundledFont{
	{
		Name:        "jetbrains",
		Family:      "JetBrainsMono Nerd Font",
		FileName:    "JetBrainsMonoNerdFont-Regular.ttf",
		Asset:       "fonts_assets/JetBrainsMonoNerdFont-Regular.ttf.gz",
		Description: "JetBrainsMono Nerd Font (ligaduras, lectura clara y glifos completos)",
	},
	{
		Name:        "firacode",
		Family:      "FiraCode Nerd Font",
		FileName:    "FiraCodeNerdFont-Regular.ttf",
		Asset:       "fonts_assets/FiraCodeNerdFont-Regular.ttf.gz",
		Description: "FiraCode Nerd Font (programación con ligaduras y Powerline)",
	},
	{
		Name:        "meslo",
		Family:      "MesloLGS Nerd Font",
		FileName:    "MesloLGSNerdFont-Regular.ttf",
		Asset:       "fonts_assets/MesloLGSNerdFont-Regular.ttf.gz",
		Description: "MesloLGS Nerd Font (estándar clásico de terminales Powerlevel10k)",
	},
	{
		Name:        "symbols",
		Family:      "Symbols Nerd Font",
		FileName:    "SymbolsNerdFont-Regular.ttf",
		Asset:       "fonts_assets/SymbolsNerdFont-Regular.ttf.gz",
		Description: "Symbols Nerd Font (fallback de iconos compatible con cualquier fuente)",
	},
}

// BundledFonts devuelve una copia del catálogo de Nerd Fonts embebidas.
func BundledFonts() []BundledFont {
	out := make([]BundledFont, len(bundledFonts))
	copy(out, bundledFonts)
	return out
}

// UserFontDirFor resuelve el directorio de fuentes del usuario para un GOOS dado.
// Acepta PI_GOMEMORY_FONT_DIR para pruebas o instalaciones personalizadas.
func UserFontDirFor(goos string, getenv func(string) string) string {
	return UserFontDirForHome(goos, "", getenv)
}

// UserFontDirForHome resuelve el directorio de fuentes usando homeDir cuando se
// proporciona (p. ej. opts.HomeDir en tests aislados), respetando PI_GOMEMORY_FONT_DIR.
func UserFontDirForHome(goos, homeDir string, getenv func(string) string) string {
	useOS := getenv == nil
	if useOS {
		getenv = os.Getenv
	}
	if override := strings.TrimSpace(getenv("PI_GOMEMORY_FONT_DIR")); override != "" {
		return override
	}
	home := strings.TrimSpace(homeDir)
	if home == "" {
		home = strings.TrimSpace(getenv("HOME"))
	}
	if home == "" && useOS {
		home, _ = os.UserHomeDir()
	}
	switch goos {
	case "darwin":
		if home == "" {
			return ""
		}
		return filepath.Join(home, "Library", "Fonts")
	case "linux":
		if homeDir == "" {
			if xdg := strings.TrimSpace(getenv("XDG_DATA_HOME")); xdg != "" {
				return filepath.Join(xdg, "fonts")
			}
		}
		if home == "" {
			return ""
		}
		return filepath.Join(home, ".local", "share", "fonts")
	case "windows":
		if homeDir == "" {
			if localAppData := strings.TrimSpace(getenv("LOCALAPPDATA")); localAppData != "" {
				return filepath.Join(localAppData, "Microsoft", "Windows", "Fonts")
			}
		}
		if home != "" {
			return filepath.Join(home, "AppData", "Local", "Microsoft", "Windows", "Fonts")
		}
		return ""
	default:
		if home == "" {
			return ""
		}
		return filepath.Join(home, ".local", "share", "fonts")
	}
}

// UserFontDir devuelve el directorio de fuentes del usuario para el SO actual.
func UserFontDir() string {
	return UserFontDirFor(runtime.GOOS, os.Getenv)
}

// ReadBundledFontTTF descomprime y devuelve los bytes TTF de una fuente embebida.
func ReadBundledFontTTF(asset string) ([]byte, error) {
	compressed, err := embeddedFonts.ReadFile(asset)
	if err != nil {
		return nil, fmt.Errorf("leer fuente embebida %s: %w", asset, err)
	}
	zr, err := gzip.NewReader(bytes.NewReader(compressed))
	if err != nil {
		return nil, fmt.Errorf("abrir gzip %s: %w", asset, err)
	}
	defer func() { _ = zr.Close() }()
	data, err := io.ReadAll(zr)
	if err != nil {
		return nil, fmt.Errorf("descomprimir %s: %w", asset, err)
	}
	return data, nil
}

// InstallBundledFonts instala las 4 Nerd Fonts embebidas de forma atómica en el
// directorio de fuentes del usuario, omitiendo las que ya existan.
func InstallBundledFonts(ctx context.Context) (FontInstallResult, error) {
	return InstallBundledFontsForHome(ctx, "")
}

// InstallBundledFontsForHome instala las 4 Nerd Fonts embebidas resolviendo el
// directorio de fuentes respecto a homeDir (o el HOME del usuario si está vacío).
func InstallBundledFontsForHome(ctx context.Context, homeDir string) (FontInstallResult, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ctx.Err(); err != nil {
		return FontInstallResult{}, err
	}
	dir := UserFontDirForHome(runtime.GOOS, homeDir, os.Getenv)
	if dir == "" {
		return FontInstallResult{}, fmt.Errorf("no se pudo determinar el directorio de fuentes del usuario")
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return FontInstallResult{Dir: dir}, fmt.Errorf("crear directorio de fuentes %s: %w", dir, err)
	}

	res := FontInstallResult{Dir: dir}
	for _, f := range bundledFonts {
		if err := ctx.Err(); err != nil {
			return res, err
		}
		dst := filepath.Join(dir, f.FileName)
		if info, err := os.Stat(dst); err == nil && info.Size() > 0 {
			res.AlreadyPresent = append(res.AlreadyPresent, f.FileName)
			continue
		}
		ttf, err := ReadBundledFontTTF(f.Asset)
		if err != nil {
			return res, err
		}
		if err := writeFileAtomic(dst, ttf, 0o644); err != nil {
			return res, fmt.Errorf("instalar fuente %s: %w", dst, err)
		}
		res.Installed = append(res.Installed, f.FileName)
	}

	if len(res.Installed) > 0 && runtime.GOOS == "linux" {
		res.CacheRefreshed = refreshLinuxFontCache(ctx, dir)
	}
	return res, nil
}

// UninstallFonts retira únicamente los archivos de fuente registrados como
// instalados por pi-gomemory dentro de dir.
func UninstallFonts(ctx context.Context, dir string, files []string) []string {
	if ctx != nil && ctx.Err() != nil {
		return nil
	}
	if strings.TrimSpace(dir) == "" || len(files) == 0 {
		return nil
	}
	var removed []string
	for _, name := range files {
		clean := filepath.Base(strings.TrimSpace(name))
		if clean == "" || clean == "." || clean == ".." {
			continue
		}
		target := filepath.Join(dir, clean)
		if err := os.Remove(target); err == nil {
			removed = append(removed, clean)
		}
	}
	if len(removed) > 0 && runtime.GOOS == "linux" {
		_ = refreshLinuxFontCache(ctx, dir)
	}
	return removed
}

func refreshLinuxFontCache(ctx context.Context, dir string) bool {
	if _, err := exec.LookPath("fc-cache"); err != nil {
		return false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	tctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	return exec.CommandContext(tctx, "fc-cache", "-f", dir).Run() == nil
}

// DetectInstalledNerdFonts busca archivos de fuentes Nerd instaladas en los
// directorios de usuario y sistema (o en PI_GOMEMORY_FONT_DIR si está definida).
func DetectInstalledNerdFonts() []string {
	seenDirs := map[string]bool{}
	var dirs []string
	addDir := func(d string) {
		if d == "" || seenDirs[d] {
			return
		}
		seenDirs[d] = true
		dirs = append(dirs, d)
	}

	if override := strings.TrimSpace(os.Getenv("PI_GOMEMORY_FONT_DIR")); override != "" {
		addDir(override)
	} else {
		addDir(UserFontDir())
		switch runtime.GOOS {
		case "darwin":
			addDir("/Library/Fonts")
		case "linux":
			if home, err := os.UserHomeDir(); err == nil && home != "" {
				addDir(filepath.Join(home, ".fonts"))
			}
			addDir("/usr/local/share/fonts")
			addDir("/usr/share/fonts")
		}
	}

	seenFonts := map[string]bool{}
	var found []string
	for _, dir := range dirs {
		entries, err := os.ReadDir(dir)
		if err != nil {
			continue
		}
		for _, e := range entries {
			name := e.Name()
			lower := strings.ToLower(name)
			if !strings.Contains(lower, "nerd") || seenFonts[name] {
				continue
			}
			switch filepath.Ext(lower) {
			case ".ttf", ".otf", ".ttc", ".otc":
				if info, err := os.Stat(filepath.Join(dir, name)); err == nil && info.Mode().IsRegular() {
					seenFonts[name] = true
					found = append(found, name)
				}
			}
		}
	}
	return found
}
