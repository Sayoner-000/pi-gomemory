package installer

import (
	"fmt"
	"io"
	"os"
	"os/exec"
	"time"
)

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
	refreshDeps(probes, cachePath, now, false, autoUpdateProbeTimeout)
	outdated := DepsStatusFor(cachePath, probes)
	selfOutdated := false
	for _, d := range outdated {
		if d.Name == "pi-gomemory" {
			selfOutdated = true
		}
	}
	local := IsLocalBuild() && !selfOutdated
	if len(outdated) == 0 && !local {
		return 0
	}
	// Los procesos hijos (update, install, sync) no abren asistentes ni preguntas.
	_ = os.Setenv("PI_GOMEMORY_SYNC_YES", "1")
	code := 0
	if local {
		fmt.Fprintf(stdout, "==> pi-gomemory %s es un build local: instalando la release oficial antes de abrir Pi...\n", Version)
		if err := autoUpdateSelf(stdout, stderr); err != nil {
			fmt.Fprintf(stderr, "%s⚠ No se pudo instalar la release oficial: %v. Se abre Pi igualmente.%s\n", ColorWarning, err, ColorReset)
			code = 1
		}
	}
	if len(outdated) > 0 {
		fmt.Fprintln(stdout, "==> Actualizando por el canal oficial antes de abrir Pi:")
		fmt.Fprint(stdout, FormatDepsNotice(outdated))
		if failed := UpdateDeps(delegateOutdated(outdated), stdout, stderr); len(failed) > 0 {
			fmt.Fprintf(stderr, "%s⚠ No se pudieron actualizar %v. Se abre Pi igualmente; reintenta con pi-gomemory-setup update.%s\n", ColorWarning, failed, ColorReset)
			code = 1
		}
		// La próxima consulta relee las versiones instaladas.
		_ = os.Remove(cachePath)
	}
	if code == 0 {
		fmt.Fprintln(stdout, "✓ Todo al día.")
	}
	return code
}
