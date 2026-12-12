//go:build linux || darwin

package installer

import (
	"errors"
	"io"
	"os"
	"runtime"
	"time"

	"golang.org/x/sys/unix"
)

type pendingByteChecker interface {
	HasPending(timeoutMs int) bool
}

func hasPendingByte(r io.Reader, timeoutMs int) bool {
	if pc, ok := r.(pendingByteChecker); ok {
		return pc.HasPending(timeoutMs)
	}
	f, ok := r.(*os.File)
	if !ok {
		return true
	}
	fd := int(f.Fd())
	deadline := time.Now().Add(time.Duration(timeoutMs) * time.Millisecond)

	// En macOS (XNU), poll(2) sobre /dev/tty devuelve POLLNVAL; select(2) sí
	// funciona con la terminal de control. En Linux, poll(2) funciona en /dev/tty
	// sin límite FD_SETSIZE. Ambos reintentan si llega EINTR (p. ej. SIGWINCH).
	if runtime.GOOS == "darwin" && fd >= 0 && fd < unix.FD_SETSIZE {
		for {
			rem := time.Until(deadline)
			if rem < 0 {
				rem = 0
			}
			var rfds unix.FdSet
			rfds.Set(fd)
			tv := unix.NsecToTimeval(rem.Nanoseconds())
			n, err := unix.Select(fd+1, &rfds, nil, nil, &tv)
			if errors.Is(err, unix.EINTR) {
				continue
			}
			if err != nil || n <= 0 {
				return false
			}
			return rfds.IsSet(fd)
		}
	}

	fds := []unix.PollFd{{
		Fd:     int32(fd),
		Events: unix.POLLIN,
	}}
	for {
		remMs := int(time.Until(deadline).Milliseconds())
		if remMs < 0 {
			remMs = 0
		}
		n, err := unix.Poll(fds, remMs)
		if errors.Is(err, unix.EINTR) {
			continue
		}
		if err != nil || n <= 0 {
			return false
		}
		return fds[0].Revents&(unix.POLLIN|unix.POLLHUP) != 0
	}
}
