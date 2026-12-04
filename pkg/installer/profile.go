package installer

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

// PortableProfile transporta valores explícitos, nunca configuraciones completas.
// Las referencias son relativas a HOME y no incluyen el contenido de las skills.
type PortableProfile struct {
	Version     int                        `json:"version"`
	Preferences map[string]json.RawMessage `json:"preferences"`
	Links       []ProfileLink              `json:"links"`
}
type ProfileLink struct {
	Path   string `json:"path"`
	Target string `json:"target"`
}

// Lista cerrada tanto de claves como de tipos/valores: una clave conocida no
// permite transportar objetos, comandos ni texto arbitrario.
func validProfilePreference(key string, raw json.RawMessage) bool {
	switch key {
	case "hideThinkingBlock":
		return string(raw) == "true" || string(raw) == "false"
	case "theme":
		var value string
		return json.Unmarshal(raw, &value) == nil && value == "gomemory"
	}
	return false
}

func profileUnder(root, path string) bool {
	rel, err := filepath.Rel(root, path)
	return err == nil && rel != "." && rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) && !filepath.IsAbs(rel)
}

// Exige contención léxica y resuelta; no reutilizar isUnder, que admite
// fuentes del anfitrión enlazadas a discos externos por diseño.
func profileRelative(home, path string) (string, error) {
	root, err := filepath.Abs(home)
	if err != nil {
		return "", err
	}
	path, err = filepath.Abs(path)
	if err != nil {
		return "", err
	}
	resolvedRoot, err := filepath.EvalSymlinks(root)
	if err != nil {
		return "", err
	}
	resolved, err := filepath.EvalSymlinks(path)
	if err != nil {
		return "", err
	}
	if !profileUnder(root, path) || !profileUnder(resolvedRoot, resolved) {
		return "", fmt.Errorf("ruta fuera de HOME")
	}
	rel, err := filepath.Rel(root, path)
	return filepath.ToSlash(rel), err
}

func exportProfile(opts *Options) (PortableProfile, error) {
	p := PortableProfile{Version: 1, Preferences: map[string]json.RawMessage{}, Links: []ProfileLink{}}
	settings := filepath.Join(opts.PiAgentDir, "settings.json")
	if _, err := profileRelative(opts.HomeDir, settings); err == nil {
		obj, err := readJSONObject(settings)
		if err != nil {
			return p, err
		}
		for k, raw := range obj {
			if validProfilePreference(k, raw) {
				p.Preferences[k] = raw
			}
		}
	} else if _, statErr := os.Lstat(settings); statErr == nil {
		return p, fmt.Errorf("settings no resoluble dentro de HOME: %w", err)
	}
	entries, err := os.ReadDir(SkillRepoDir(opts.HomeDir))
	if os.IsNotExist(err) {
		return p, nil
	}
	if err != nil {
		return p, err
	}
	desired, _ := planHostLinks(opts.HomeDir, map[string]string{})
	for _, entry := range entries {
		if entry.Type()&os.ModeSymlink == 0 {
			continue
		}
		path := filepath.Join(SkillRepoDir(opts.HomeDir), entry.Name())
		target, err := os.Readlink(path)
		if err != nil {
			return p, err
		}
		// Solo las referencias que la sincronización reconoce y gestiona.
		if target != desired[entry.Name()] || !hostSourceLink(path, opts.HomeDir) {
			continue
		}
		relTarget, err := profileRelative(opts.HomeDir, target)
		if err != nil {
			continue
		}
		relPath, err := profileRelative(opts.HomeDir, path)
		if err != nil {
			continue
		}
		p.Links = append(p.Links, ProfileLink{Path: relPath, Target: relTarget})
	}
	return p, nil
}

// RunProfile no accede a red ni instala componentes. Import lee JSON de stdin.
func RunProfile(opts *Options, args []string, in io.Reader, out, errOut io.Writer) int {
	if len(args) != 1 || (args[0] != "export" && args[0] != "import") {
		fmt.Fprintln(errOut, "Uso: pi-gomemory-setup profile export | profile import < perfil.json")
		return 2
	}
	var err error
	if args[0] == "export" {
		var p PortableProfile
		p, err = exportProfile(opts)
		if err == nil {
			err = json.NewEncoder(out).Encode(p)
		}
	} else {
		err = importProfile(opts, in)
	}
	if err != nil {
		fmt.Fprintf(errOut, "Error de perfil: %v\n", err)
		return 1
	}
	return 0
}
