package installer

import (
	"crypto/sha256"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

const installTestVersion = "v1.2.3"

func makeInstallShRelease(t *testing.T, root, setup string) (release, name, digest string) {
	t.Helper()
	release = filepath.Join(root, "release")
	pkg := filepath.Join(root, "pkg")
	writeExec(t, filepath.Join(pkg, "pi-gomemory-setup"), setup)
	goos, arch := hostReleaseTarget(t)
	name = "pi-gomemory-setup_" + installTestVersion + "_" + goos + "_" + arch + ".tar.gz"
	if err := os.MkdirAll(release, 0o755); err != nil {
		t.Fatal(err)
	}
	archive := filepath.Join(release, name)
	if out, err := exec.Command("tar", "-czf", archive, "-C", pkg, "pi-gomemory-setup").CombinedOutput(); err != nil {
		t.Fatalf("tar: %v\n%s", err, out)
	}
	data, err := os.ReadFile(archive)
	if err != nil {
		t.Fatal(err)
	}
	digest = fmt.Sprintf("%x", sha256.Sum256(data))
	writeFile(t, filepath.Join(release, "SHA256SUMS"), digest+"  "+name+"\n")
	return release, name, digest
}

// Deliberadamente no simula criptografía: comprueba la invocación de gh y
// devuelve las filas que gh --jq entregaría a install.sh tras verificar.
func writeInstallShGH(t *testing.T, dir string) {
	t.Helper()
	writeExec(t, filepath.Join(dir, "gh"), `set -eu
[ "$#" -eq 16 ] && [ "$1 $2" = 'attestation verify' ] && [ "$4" = --bundle ] && [ -s "$5" ] || exit 2
[ "$6 $7" = '--repo Sayoner-000/pi-gomemory' ]
[ "$8 $9" = '--cert-identity https://github.com/Sayoner-000/pi-gomemory/.github/workflows/release.yml@refs/heads/main' ]
[ "${10} ${11} ${12}" = '--source-ref refs/heads/main --deny-self-hosted-runners' ]
[ "${13} ${14} ${15}" = '--format json --jq' ]
[ "${16}" = '.[].verificationResult.statement.subject[] | [.name, .digest.sha256] | @tsv' ]
[ -z "${GH_TOKEN:-}${GITHUB_TOKEN:-}" ]
[ "$GH_PROMPT_DISABLED" = 1 ]
while IFS= read -r row; do
  [ "$row" != 'firma inválida' ] || exit 1
  printf '%s\n' "$row"
done < "$5"`)
}

func TestInstallShVerifiesBeforeExtraction(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		name string
		rows string
		want string
	}{
		{name: "sin bundle", want: "No se pudo descargar la atestación"},
		{name: "sin gh", rows: "$NAME\t$DIGEST\n", want: "Se requiere GitHub CLI (gh)"},
		{name: "firma inválida", rows: "firma inválida\n", want: "No se pudo verificar la procedencia"},
		{name: "paquete renombrado", rows: "otra_plataforma.tar.gz\t$DIGEST\n", want: "No se pudo verificar la procedencia"},
		{name: "sujetos mezclados", rows: "$NAME\tincorrecto\notro.tar.gz\t$DIGEST\n", want: "No se pudo verificar la procedencia"},
		{name: "paquete válido", rows: "$NAME\t$DIGEST\n"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			root := t.TempDir()
			release, name, digest := makeInstallShRelease(t, root, `if [ "$1" = install ]; then printf 'install\n' > "$INSTALL_LOG"; fi`)
			shim := filepath.Join(root, "shim")
			installDir := filepath.Join(root, "custom-bin")
			old := filepath.Join(installDir, "pi-gomemory-setup")
			writeExec(t, old, "exit 31")
			previous := readFile(t, old)
			if err := os.Mkdir(shim, 0o755); err != nil {
				t.Fatal(err)
			}
			for _, tool := range []string{"awk", "bash", "chmod", "cp", "curl", "env", "grep", "gzip", "mkdir", "mktemp", "mv", "rm", "tr", "uname"} {
				linkInstallShTool(t, shim, tool)
			}
			if _, err := exec.LookPath("sha256sum"); err == nil {
				linkInstallShTool(t, shim, "sha256sum")
			} else {
				linkInstallShTool(t, shim, "shasum")
			}
			if tc.rows != "" {
				rows := strings.NewReplacer("$NAME", name, "$DIGEST", digest).Replace(tc.rows)
				writeFile(t, filepath.Join(release, name+".bundle.jsonl"), rows)
			}
			if tc.name != "sin gh" {
				writeInstallShGH(t, shim)
			}
			realTar, err := exec.LookPath("tar")
			if err != nil {
				t.Fatal(err)
			}
			tarLog, installLog := filepath.Join(root, "extracted"), filepath.Join(root, "installed")
			writeExec(t, filepath.Join(shim, "tar"), `printf 'tar\n' > "$TAR_LOG"; exec "$REAL_TAR" "$@"`)
			script, err := filepath.Abs(filepath.Join("..", "..", "install.sh"))
			if err != nil {
				t.Fatal(err)
			}
			cmd := exec.Command("bash", script)
			cmd.Dir = root // Nunca selecciona la compilación local.
			cmd.Env = append(os.Environ(), "HOME="+root, "PATH="+shim,
				"TAR_LOG="+tarLog, "REAL_TAR="+realTar, "INSTALL_LOG="+installLog, "GH_TOKEN=sin-propagar",
				"PI_GOMEMORY_BIN_DIR="+installDir, "PI_GOMEMORY_VERSION="+installTestVersion, "PI_GOMEMORY_BASE_URL=file://"+release)
			out, err := cmd.CombinedOutput()
			if tc.want == "" {
				if err != nil || readFile(t, tarLog) != "tar\n" || readFile(t, installLog) != "install\n" || readFile(t, old) == previous {
					t.Fatalf("el paquete válido debía extraerse e instalarse: %v\n%s", err, out)
				}
				return
			}
			if err == nil || !strings.Contains(string(out), tc.want) {
				t.Errorf("se esperaba rechazar por %q: %v\n%s", tc.want, err, out)
			}
			for _, path := range []string{tarLog, installLog} {
				if _, err := os.Stat(path); !os.IsNotExist(err) {
					t.Errorf("el paquete rechazado alcanzó %s: %v", filepath.Base(path), err)
				}
			}
			if got := readFile(t, old); got != previous {
				t.Error("el paquete rechazado reemplazó el binario anterior")
			}
		})
	}
}

func linkInstallShTool(t *testing.T, dir, name string) {
	t.Helper()
	path, err := exec.LookPath(name)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(path, filepath.Join(dir, name)); err != nil {
		t.Fatal(err)
	}
}
