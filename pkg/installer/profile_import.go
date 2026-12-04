package installer

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

// Los destinos de escritura no pueden atravesar enlaces (ni siquiera hacia
// otro lugar de HOME). HOME sí puede ser un alias como /tmp en macOS.
func profileWritePath(home, path string) error {
	home, err := filepath.Abs(home)
	if err != nil {
		return err
	}
	path, err = filepath.Abs(path)
	if err != nil {
		return err
	}
	if !profileUnder(home, path) {
		return fmt.Errorf("destino fuera de HOME")
	}
	rel, _ := filepath.Rel(home, path)
	cur := home
	for _, part := range strings.Split(rel, string(filepath.Separator)) {
		cur = filepath.Join(cur, part)
		info, err := os.Lstat(cur)
		if os.IsNotExist(err) {
			continue
		}
		if err != nil {
			return err
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return fmt.Errorf("destino de escritura enlazado: %s", cur)
		}
	}
	return nil
}

func validProfileLink(l ProfileLink) bool {
	if strings.ContainsAny(l.Path+l.Target, "\\:\x00") || filepath.IsAbs(l.Path) || filepath.IsAbs(l.Target) {
		return false
	}
	name := strings.TrimPrefix(l.Path, ".pi-gomemory/skills/")
	if name == l.Path || name == "" || name == "." || name == ".." || strings.Contains(name, "/") {
		return false
	}
	for _, src := range hostSkillSources {
		if l.Target == strings.TrimPrefix(src, "~/")+"/"+name {
			return true
		}
	}
	return false
}

func importProfile(opts *Options, in io.Reader) error {
	if in == nil {
		return fmt.Errorf("falta perfil en stdin")
	}
	data, err := io.ReadAll(io.LimitReader(in, (1<<20)+1))
	if err != nil {
		return err
	}
	if len(data) > 1<<20 {
		return fmt.Errorf("perfil excede 1 MiB")
	}
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.DisallowUnknownFields()
	var p PortableProfile
	if err = dec.Decode(&p); err != nil {
		return err
	}
	if dec.Decode(new(any)) != io.EOF {
		return fmt.Errorf("contenido adicional tras el perfil")
	}
	if p.Version != 1 {
		return fmt.Errorf("versión de perfil no admitida")
	}
	for key, raw := range p.Preferences {
		if !validProfilePreference(key, raw) {
			return fmt.Errorf("preferencia no permitida: %s", key)
		}
	}
	// Toda validación precede a las escrituras. No se sobrescriben colisiones,
	// aunque se trate de otra preferencia gestionada.
	settings := filepath.Join(opts.PiAgentDir, "settings.json")
	var obj map[string]json.RawMessage
	if len(p.Preferences) > 0 {
		if err = profileWritePath(opts.HomeDir, settings); err != nil {
			return err
		}
		obj, err = readJSONObject(settings)
		if err != nil {
			return err
		}
		for key, raw := range p.Preferences {
			if cur, ok := obj[key]; ok && !sameJSON(cur, raw) {
				return fmt.Errorf("colisión de preferencia: %s", key)
			}
			obj[key] = raw
		}
	}
	seen := map[string]bool{}
	var create []ProfileLink
	for _, l := range p.Links {
		if !validProfileLink(l) || seen[l.Path] {
			return fmt.Errorf("referencia de enlace no permitida")
		}
		seen[l.Path] = true
		target := filepath.Join(opts.HomeDir, filepath.FromSlash(l.Target))
		if _, err = profileRelative(opts.HomeDir, target); err != nil {
			return fmt.Errorf("destino no resoluble en HOME: %w", err)
		}
		if _, err = profileRelative(opts.HomeDir, filepath.Join(target, "SKILL.md")); err != nil {
			return fmt.Errorf("skill no resoluble: %w", err)
		}
		name := filepath.Base(l.Path)
		if !externalSkillAllowed(opts.HomeDir, name, target) {
			return fmt.Errorf("skill externa no verificada: %s", name)
		}
		dst := filepath.Join(opts.HomeDir, filepath.FromSlash(l.Path))
		if cur, e := os.Readlink(dst); e == nil {
			if cur != target {
				return fmt.Errorf("colisión de enlace: %s", l.Path)
			}
			// También se valida la ruta del directorio antes de aceptar idempotencia.
			if err = profileWritePath(opts.HomeDir, filepath.Dir(dst)); err != nil {
				return err
			}
			continue
		}
		if err = profileWritePath(opts.HomeDir, dst); err != nil {
			return err
		}
		if _, e := os.Lstat(dst); e == nil {
			return fmt.Errorf("colisión de enlace: %s", l.Path)
		} else if !os.IsNotExist(e) {
			return e
		}
		create = append(create, l)
	}
	var created []string
	rollback := func() {
		for _, path := range created {
			_ = os.Remove(path)
		}
	}
	for _, l := range create {
		dst := filepath.Join(opts.HomeDir, filepath.FromSlash(l.Path))
		if err = os.MkdirAll(filepath.Dir(dst), 0755); err != nil {
			rollback()
			return err
		}
		if err = os.Symlink(filepath.Join(opts.HomeDir, filepath.FromSlash(l.Target)), dst); err != nil {
			rollback()
			return err
		}
		created = append(created, dst)
	}
	if len(p.Preferences) > 0 {
		if err = os.MkdirAll(filepath.Dir(settings), 0755); err == nil {
			err = writeJSONObject(settings, obj)
		}
		if err != nil {
			rollback()
			return err
		}
	}
	return nil
}
