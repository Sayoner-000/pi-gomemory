package installer

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// installedVersionTimeout acota la lectura de la versión del binario instalado.
const installedVersionTimeout = 3 * time.Second

var baseSemverRe = regexp.MustCompile(`^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$`)

// BaseSemver devuelve la versión estable "vX.Y.Z" de una etiqueta, incluida la
// salida de `git describe` de un build local ("v1.40.0-3-gabc" → "v1.40.0").
// Con "dev" o texto libre devuelve false.
func BaseSemver(v string) (string, bool) {
	m := baseSemverRe.FindStringSubmatch(strings.TrimSpace(v))
	if m == nil {
		return "", false
	}
	return "v" + m[1] + "." + m[2] + "." + m[3], true
}

// installedBinaryVersion ejecuta `<dir>/pi-gomemory-setup version` y devuelve
// su salida; "" si no existe, es el propio binario en curso o falla.
func installedBinaryVersion(dir string) string {
	if dir == "" {
		return ""
	}
	bin := filepath.Join(dir, "pi-gomemory-setup")
	resolved, err := filepath.EvalSymlinks(bin)
	if err != nil {
		return ""
	}
	if self, err := os.Executable(); err == nil {
		if s, err := filepath.EvalSymlinks(self); err == nil && s == resolved {
			return ""
		}
	}
	ctx, cancel := context.WithTimeout(context.Background(), installedVersionTimeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, resolved, "version")
	cmd.WaitDelay = time.Second
	out, err := cmd.Output()
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(out))
}

// versionDoctorItem resume en doctor de dónde viene el binario y si coincide
// con el manifiesto y la última release conocida (caché de deps, sin red).
func versionDoctorItem(opts *Options) CheckItem {
	item := CheckItem{Name: "Versión pi-gomemory", Status: "OK"}
	cur, _ := BaseSemver(Version)
	manifest := ""
	if m, err := ReadManifest(opts.HomeDir); err == nil && m != nil {
		manifest = m.Version
	}
	latest := ""
	for _, d := range cachedDeps(DefaultDepsCachePath(opts.PiAgentDir)) {
		if d.Name == "pi-gomemory" {
			latest = d.Latest
		}
	}
	source := "release oficial"
	if IsLocalBuild() {
		source = "build local"
	}
	details := fmt.Sprintf("%s (%s) · manifiesto %s", Version, source, orUnknown(manifest))
	if latest != "" {
		details += " · última release " + latest
	}
	mBase, mOK := BaseSemver(manifest)
	switch {
	case cur != "" && mOK && IsNewer(mBase, cur):
		item.Status = "FAIL"
		details += fmt.Sprintf(" — el binario es más viejo que lo instalado (%s): ejecuta pi-gomemory-setup update", manifest)
	case IsLocalBuild():
		item.Status = "WARN"
		details += " — build local: el launcher lo reemplaza por la release oficial al abrir pi-gomemory"
	case cur != "" && IsNewer(latest, cur):
		item.Status = "WARN"
		details += fmt.Sprintf(" — %s disponible: se instala al abrir pi-gomemory o con pi-gomemory-setup update", latest)
	}
	item.Details = details
	return item
}

func orUnknown(s string) string {
	if s == "" {
		return "desconocido"
	}
	return s
}

// CheckDowngrade impide que install deje una versión más vieja que la
// instalada (HCD-109): compara la versión en curso con la del manifiesto y la
// del binario instalado. Con allow, o si la versión en curso no es comparable
// ("dev"), no bloquea.
func CheckDowngrade(opts *Options, running string, allow bool) error {
	if allow {
		return nil
	}
	cur, ok := BaseSemver(running)
	if !ok {
		return nil
	}
	type found struct{ where, version string }
	var installed []found
	binDir := opts.LocalBinDir
	if m, err := ReadManifest(opts.HomeDir); err == nil && m != nil {
		installed = append(installed, found{"manifiesto " + ManifestPath(opts.HomeDir), m.Version})
		if m.BinDir != "" {
			binDir = m.BinDir
		}
	}
	if v := installedBinaryVersion(binDir); v != "" {
		installed = append(installed, found{"binario " + filepath.Join(binDir, "pi-gomemory-setup"), v})
	}
	for _, f := range installed {
		base, ok := BaseSemver(f.version)
		if ok && IsNewer(base, cur) {
			return fmt.Errorf("vuelta atrás bloqueada: este binario es %s y ya está instalada %s (%s). "+
				"Actualiza por el canal oficial con `pi-gomemory-setup update`; para forzarlo usa --allow-downgrade",
				running, f.version, f.where)
		}
	}
	return nil
}
