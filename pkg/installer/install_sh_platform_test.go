package installer

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// TestInstallShPlatforms comprueba que install.sh solo acepta Linux (cualquier
// distribución, y Windows mediante WSL 2, que se identifica como linux) y que
// rechaza macOS y Windows nativo antes de descargar nada (v2.4.0).
func TestInstallShPlatforms(t *testing.T) {
	t.Parallel()
	script, err := filepath.Abs(filepath.Join("..", "..", "install.sh"))
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		kernel string
		want   string
	}{
		{kernel: "Darwin", want: "Se requiere Linux o Windows con WSL 2"},
		{kernel: "MINGW64_NT-10.0-22631", want: "Windows nativo no está soportado"},
		{kernel: "MSYS_NT-10.0-22631", want: "Windows nativo no está soportado"},
		{kernel: "CYGWIN_NT-10.0", want: "Windows nativo no está soportado"},
		{kernel: "FreeBSD", want: "Se requiere Linux o Windows con WSL 2"},
	} {
		t.Run(tc.kernel, func(t *testing.T) {
			root := t.TempDir()
			shim := filepath.Join(root, "shim")
			if err := os.Mkdir(shim, 0o755); err != nil {
				t.Fatal(err)
			}
			for _, tool := range []string{"bash", "tr", "grep", "mkdir"} {
				linkInstallShTool(t, shim, tool)
			}
			// curl delata cualquier descarga posterior al filtro de plataforma.
			writeExec(t, filepath.Join(shim, "curl"), `printf 'curl\n' > "$CURL_LOG"; exit 9`)
			writeExec(t, filepath.Join(shim, "uname"), `case "$1" in -s) printf '%s\n' "$FAKE_KERNEL" ;; -m) printf 'x86_64\n' ;; esac`)
			curlLog := filepath.Join(root, "curl")
			cmd := exec.Command("bash", script)
			cmd.Dir = root
			cmd.Env = []string{"HOME=" + root, "PATH=" + shim, "FAKE_KERNEL=" + tc.kernel, "CURL_LOG=" + curlLog,
				"PI_GOMEMORY_BIN_DIR=" + filepath.Join(root, "bin")}
			out, err := cmd.CombinedOutput()
			if err == nil || !strings.Contains(string(out), tc.want) {
				t.Fatalf("se esperaba rechazar %s con %q: %v\n%s", tc.kernel, tc.want, err, out)
			}
			if _, err := os.Stat(curlLog); !os.IsNotExist(err) {
				t.Errorf("%s llegó a descargar pese a no estar soportado", tc.kernel)
			}
			if _, err := os.Stat(filepath.Join(root, "bin")); !os.IsNotExist(err) {
				t.Errorf("%s creó el directorio de instalación pese a no estar soportado", tc.kernel)
			}
		})
	}
}
