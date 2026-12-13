package installer

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

const (
	maxReleaseBundleBytes = 1 << 20
	releaseSourceRef      = "refs/heads/main"
	releaseSigner         = "https://github.com/" + updateRepo + "/.github/workflows/release.yml@" + releaseSourceRef
)

func verifyReleaseProvenance(name, digest string, tarball, bundle []byte, timeout time.Duration) error {
	gh, err := exec.LookPath("gh")
	if err != nil {
		return fmt.Errorf("se requiere GitHub CLI (gh) de confianza: %w", err)
	}
	dir, err := os.MkdirTemp("", "pi-gomemory-verify-*")
	if err != nil {
		return fmt.Errorf("crear directorio de verificación: %w", err)
	}
	defer os.RemoveAll(dir)
	archivePath, bundlePath := filepath.Join(dir, "package.tar.gz"), filepath.Join(dir, "package.bundle.jsonl")
	if err := writeFileAtomic(archivePath, tarball, 0o600); err != nil {
		return fmt.Errorf("preparar paquete para gh: %w", err)
	}
	if err := writeFileAtomic(bundlePath, bundle, 0o600); err != nil {
		return fmt.Errorf("preparar atestación para gh: %w", err)
	}
	home := filepath.Join(dir, "home")
	if err := os.Mkdir(home, 0o700); err != nil {
		return fmt.Errorf("crear HOME temporal para gh: %w", err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, gh, "attestation", "verify", archivePath, "--bundle", bundlePath,
		"--repo", updateRepo, "--cert-identity", releaseSigner, "--source-ref", releaseSourceRef,
		"--deny-self-hosted-runners", "--format", "json",
		"--jq", `.[].verificationResult.statement.subject[] | [.name, .digest.sha256] | @tsv`)
	cmd.Env = []string{"PATH=" + os.Getenv("PATH"), "HOME=" + home, "GH_PROMPT_DISABLED=1"}
	rows, err := cmd.Output()
	if err != nil {
		if ctx.Err() != nil {
			return fmt.Errorf("se agotó el tiempo de verificación de gh: %w", ctx.Err())
		}
		return fmt.Errorf("gh no pudo verificar la atestación; comprueba la conexión y que gh admite attestation verify: %w", err)
	}
	// Cada fila representa un único sujeto autenticado por gh. No aceptar el
	// nombre del archivo local ni unir el nombre de un sujeto con otro digest.
	for row := range strings.SplitSeq(string(rows), "\n") {
		if row == name+"\t"+digest {
			return nil
		}
	}
	return errors.New("ningún sujeto autenticado coincide a la vez con el nombre y el SHA-256 del paquete")
}
