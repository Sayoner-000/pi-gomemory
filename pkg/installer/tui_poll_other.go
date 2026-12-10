//go:build !linux && !darwin

package installer

import "io"

type pendingByteChecker interface {
	HasPending(timeoutMs int) bool
}

func hasPendingByte(r io.Reader, timeoutMs int) bool {
	if pc, ok := r.(pendingByteChecker); ok {
		return pc.HasPending(timeoutMs)
	}
	return true
}
