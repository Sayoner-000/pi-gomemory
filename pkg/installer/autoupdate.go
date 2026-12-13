package installer

import (
	"fmt"
	"io"
	"os"
	"os/exec"
	"strings"
	"time"
)

const autoUpdateReportEnv = "PI_GOMEMORY_AUTO_UPDATE_REPORT"

func writeAutoUpdateReport(level, msg string) {
	path := strings.TrimSpace(os.Getenv(autoUpdateReportEnv))
	if path == "" || strings.TrimSpace(msg) == "" {
		return
	}
	fi, err := os.Lstat(path)
	if err != nil || !fi.Mode().IsRegular() {
		return
	}
	clean := strings.Map(func(r rune) rune {
		if r < 0x20 || r == 0x7f {
			return ' '
		}
		return r
	}, msg)
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return
	}
	defer f.Close()
	_, _ = fmt.Fprintf(f, "%s\t%s\n", level, strings.TrimSpace(clean))
}

// autoUpdateProbeTimeout acota la consulta en red del arranque: sin red o con
// la red lenta, Pi se abre igualmente (HCD-109).
var autoUpdateProbeTimeout = 8 * time.Second

// autoUpdateSelf reemplaza un build local por la release oficial con
// `pi-gomemory-setup update --yes` del propio binario.
var autoUpdateSelf = func(stdout, stderr io.Writer) error {
	exe, err := selfExecutable()
	if err != nil {
		return err
	}
	cmd := exec.Command(exe, "update", "--yes")
	cmd.Stdout, cmd.Stderr = stdout, stderr
	return cmd.Run()
}

// RunAutoUpdate es `pi-gomemory-setup auto-update`, que el launcher ejecuta
// antes de abrir Pi (HCD-109). Consulta la red como mucho una vez por hora
// (caché de deps-refresh) con un timeout corto y, si hay versiones nuevas,
// las instala sin preguntar por el canal oficial de cada componente. Un build
// local se reemplaza por la release. Respeta PI_GOMEMORY_NO_UPDATE_CHECK.
// Devuelve 0 si no había nada que hacer o todo se actualizó.
func RunAutoUpdate(probes []DepProbe, cachePath string, now time.Time, stdout, stderr io.Writer) int {
	if UpdateCheckDisabled() {
		return 0
	}
	states := refreshDeps(probes, cachePath, now, false, autoUpdateProbeTimeout)
	outdated := DepsStatusFor(cachePath, probes)
	var probeErrors []string
	for _, s := range states {
		if s.Error != "" {
			probeErrors = append(probeErrors, s.Name)
		}
	}
	selfOutdated := false
	for _, d := range outdated {
		if d.Name == "pi-gomemory" {
			selfOutdated = true
		}
	}
	local := IsLocalBuild() && !selfOutdated
	if len(outdated) == 0 && !local {
		if len(probeErrors) > 0 {
			writeAutoUpdateReport("warning", fmt.Sprintf("No se pudo comprobar actualización de: %s. Usa /componentes para reintentar.", strings.Join(probeErrors, ", ")))
		}
		return 0
	}
	// Los procesos hijos (update, install, sync) no abren asistentes ni preguntas.
	_ = os.Setenv("PI_GOMEMORY_SYNC_YES", "1")
	code := 0
	var updatedLabels, failedLabels []string
	if local {
		fmt.Fprintf(stdout, "==> pi-gomemory %s es un build local: instalando la release oficial antes de abrir Pi...\n", Version)
		if err := autoUpdateSelf(stdout, stderr); err != nil {
			fmt.Fprintf(stderr, "%s⚠ No se pudo instalar la release oficial: %v. Se abre Pi igualmente.%s\n", ColorWarning, err, ColorReset)
			failedLabels = append(failedLabels, "pi-gomemory")
			code = 1
		} else {
			updatedLabels = append(updatedLabels, "pi-gomemory (release oficial)")
		}
	}
	if len(outdated) > 0 {
		fmt.Fprintln(stdout, "==> Actualizando por el canal oficial antes de abrir Pi:")
		fmt.Fprint(stdout, FormatDepsNotice(outdated))
		failed := UpdateDeps(delegateOutdated(outdated), stdout, stderr)
		if len(failed) > 0 {
			fmt.Fprintf(stderr, "%s⚠ No se pudieron actualizar %v. Se abre Pi igualmente; reintenta con pi-gomemory-setup update.%s\n", ColorWarning, failed, ColorReset)
			failedLabels = append(failedLabels, failed...)
			code = 1
		} else {
			for _, d := range outdated {
				updatedLabels = append(updatedLabels, fmt.Sprintf("%s (%s → %s)", d.Name, d.Current, d.Latest))
			}
		}
		// La próxima consulta relee las versiones instaladas.
		_ = os.Remove(cachePath)
	}
	if code == 0 {
		fmt.Fprintln(stdout, "✓ Todo al día.")
		if len(updatedLabels) > 0 {
			writeAutoUpdateReport("info", fmt.Sprintf("Actualizado al arrancar: %s.", strings.Join(updatedLabels, ", ")))
		}
	} else if len(failedLabels) > 0 {
		writeAutoUpdateReport("warning", fmt.Sprintf("No se pudo actualizar al arrancar: %s. Usa /componentes o pi-gomemory-setup update.", strings.Join(failedLabels, ", ")))
	}
	return code
}
