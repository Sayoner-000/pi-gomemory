package installer

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"time"
)

const releaseSkillName = "gitlab-release"

var errReleaseSkillUnavailable = errors.New("no hay una copia de gitlab-release verificable; actualiza mem y vuelve a sincronizar")

// No se embebe una segunda copia. El binario de gomemory permite obtener la
// skill incluso en un HOME que solo usa Pi. Las versiones anteriores de mem
// pueden aportar una copia íntegra que ya se instaló en otro agente.
func releaseSkillContent(home, repo string) ([]byte, error) {
	if home != "" {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		cmd := exec.CommandContext(ctx, "mem", "skill", releaseSkillName)
		cmd.Dir = home
		cmd.WaitDelay = 250 * time.Millisecond
		var out releaseSkillOutput
		cmd.Stdout = &out
		if err := cmd.Run(); err == nil && isReleaseSkill(out.buf.Bytes()) {
			return out.buf.Bytes(), nil
		}
		if body, ok := memSkillContent(home, repo, releaseSkillName); ok && isReleaseSkill(body) {
			return body, nil
		}
	}
	return nil, errReleaseSkillUnavailable
}

// Usa los bytes ya comprobados, sin borrar la edición local si la fuente deja
// de estar disponible antes de que termine la sincronización.
func restoreReleaseSkillCopy(repo string, body []byte) error {
	dir := filepath.Join(repo, releaseSkillName)
	info, err := os.Lstat(dir)
	switch {
	case errors.Is(err, os.ErrNotExist):
	case err != nil:
		return err
	case !info.IsDir() || !onlySkillFile(dir):
		return fmt.Errorf("%s contiene un enlace o archivos propios; muévelos antes de reponer la skill", dir)
	}
	return writeSkillCopy(dir, body)
}

func isReleaseSkill(body []byte) bool {
	return len(body) <= maxSkillBytes && bytes.HasPrefix(body, []byte("---\nname: gitlab-release\n"))
}

// Un buffer embebido expondría ReadFrom a io.Copy y eludiría el límite.
type releaseSkillOutput struct{ buf bytes.Buffer }

func (b *releaseSkillOutput) Write(data []byte) (int, error) {
	if len(data) > maxSkillBytes-b.buf.Len() {
		return 0, fmt.Errorf("salida de mem skill supera %d bytes", maxSkillBytes)
	}
	return b.buf.Write(data)
}
