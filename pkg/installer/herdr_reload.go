package installer

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os/exec"
	"time"
)

// ReloadHerdrTheme pide a la CLI que recargue la sesión activa, sin lanzar
// ni reiniciar Herdr. La CLI conserva HERDR_SESSION y HERDR_SOCKET_PATH.
// La ausencia de Herdr o de una sesión activa no es un error.
func ReloadHerdrTheme(ctx context.Context) (bool, error) {
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	out, err := exec.CommandContext(ctx, "herdr", "server", "reload-config").Output()
	if errors.Is(err, exec.ErrNotFound) {
		return false, nil
	}
	if ctx.Err() != nil {
		return false, ctx.Err()
	}
	var reply struct {
		Result struct {
			Type   string
			Status string
		}
		Error struct{ Code string }
	}
	if len(out) == 0 {
		var failure *exec.ExitError
		if errors.As(err, &failure) {
			out = failure.Stderr
		}
	}
	if parseErr := json.Unmarshal(out, &reply); parseErr != nil {
		if err != nil {
			return false, err
		}
		return false, fmt.Errorf("respuesta de recarga no válida: %w", parseErr)
	}
	if reply.Error.Code == "server_not_running" {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	if reply.Result.Type != "config_reload" || reply.Result.Status != "applied" {
		return false, errors.New("Herdr no confirmó que aplicó la configuración completa")
	}
	return true, nil
}
