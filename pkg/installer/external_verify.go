package installer

import (
	"crypto/sha1"
	"encoding/hex"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"time"
)

// Git tree IDs bind the complete skill folder, including executable bits.
func skillGitObject(kind string, data []byte) []byte {
	h := sha1.New()
	fmt.Fprintf(h, "%s %d\x00", kind, len(data))
	h.Write(data)
	return h.Sum(nil)
}

var externalSkillTree = skillTreeID

func skillTreeID(dir string) (string, error) {
	info, err := os.Lstat(dir)
	if err != nil || !info.IsDir() {
		return "", fmt.Errorf("skill no es directorio regular: %s", dir)
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return "", err
	}
	sort.Slice(entries, func(i, j int) bool {
		a, b := entries[i].Name(), entries[j].Name()
		if entries[i].IsDir() {
			a += "/"
		}
		if entries[j].IsDir() {
			b += "/"
		}
		return a < b
	})
	var tree []byte
	for _, e := range entries {
		path := filepath.Join(dir, e.Name())
		info, err := os.Lstat(path)
		if err != nil {
			return "", err
		}
		var mode string
		var hash []byte
		if info.IsDir() {
			mode = "40000"
			id, err := skillTreeID(path)
			if err != nil {
				return "", err
			}
			hash, _ = hex.DecodeString(id)
		} else if info.Mode().IsRegular() {
			mode = "100644"
			if info.Mode()&0111 != 0 {
				mode = "100755"
			}
			data, err := os.ReadFile(path)
			if err != nil {
				return "", err
			}
			hash = skillGitObject("blob", data)
		} else {
			return "", fmt.Errorf("archivo no regular en skill: %s", path)
		}
		tree = append(tree, []byte(mode+" "+e.Name()+"\x00")...)
		tree = append(tree, hash...)
	}
	return hex.EncodeToString(skillGitObject("tree", tree)), nil
}

func verifiedExternalSkill(home string, s ExternalSkill) bool {
	id, err := externalSkillTree(externalSkillDir(home, s.Name))
	return err == nil && (id == s.Tree || (s.CheckoutTree != "" && id == s.CheckoutTree))
}

// Instala en un HOME privado en el mismo filesystem; publica solo tras verificar.
func installVerifiedExternal(opts *Options, s ExternalSkill, timeout time.Duration) error {
	parent := filepath.Dir(externalSkillDir(opts.HomeDir, s.Name))
	if err := os.MkdirAll(parent, 0755); err != nil {
		return err
	}
	stage, err := os.MkdirTemp(parent, ".pi-gomemory-verify-")
	if err != nil {
		return err
	}
	cleanup := true
	defer func() {
		if cleanup {
			_ = os.RemoveAll(stage)
		}
	}()
	if err = runInstaller("npx", externalSkillAddArgs(s), []string{"HOME=" + stage, "XDG_CONFIG_HOME=" + filepath.Join(stage, ".config"), "PI_CODING_AGENT_DIR=" + filepath.Join(stage, ".pi", "agent")}, stage, io.Discard, timeout); err != nil {
		return err
	}
	if !verifiedExternalSkill(stage, s) {
		return fmt.Errorf("contenido no coincide con árbol fijado %s", s.Tree)
	}
	dst := externalSkillDir(opts.HomeDir, s.Name)
	backup := filepath.Join(stage, "previous")
	hadPrevious := false
	if _, err = os.Lstat(dst); err == nil {
		if err = os.Rename(dst, backup); err != nil {
			return err
		}
		hadPrevious = true
	} else if !os.IsNotExist(err) {
		return err
	}
	if err = os.Rename(externalSkillDir(stage, s.Name), dst); err != nil {
		if hadPrevious {
			if restore := os.Rename(backup, dst); restore != nil {
				cleanup = false // conserva la copia previa para recuperación manual
				return fmt.Errorf("publicación fallida: %v; restauración: %v; copia conservada en %s", err, restore, backup)
			}
		}
		return err
	}
	return nil
}

func externalSkillAllowed(home, name, path string) bool {
	for _, s := range ExternalSkills() {
		if s.Name == name {
			id, err := externalSkillTree(path)
			return err == nil && (id == s.Tree || (s.CheckoutTree != "" && id == s.CheckoutTree))
		}
	}
	return true
}
