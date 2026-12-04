package installer

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestDoctorRetiredAntigravityExactPackage(t *testing.T) {
	for _, tc := range []struct {
		name, source string
		want         bool
	}{
		{"sin versión", "npm:pi-antigravity", true},
		{"versionado", "npm:pi-antigravity@0.15.0", true},
		{"parecido", "npm:pi-antigravity-extra@1.0.0", false},
		{"scope distinto", "npm:@other/pi-antigravity@1.0.0", false},
		{"agy sin paquete", "", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			opts := sandbox(t)
			bin := t.TempDir()
			t.Setenv("PATH", bin)
			agy := filepath.Join(bin, "agy")
			writeFile(t, agy, "#!/bin/sh\nexit 0\n")
			if err := os.Chmod(agy, 0755); err != nil {
				t.Fatal(err)
			}
			settings := filepath.Join(opts.PiAgentDir, "settings.json")
			data, _ := json.Marshal(map[string]any{"packages": []string{tc.source}})
			writeFile(t, settings, string(data))
			plugin, agent := false, false
			for _, item := range RunDoctor(opts) {
				if item.Name == "Plugin pi-antigravity (Google)" {
					plugin = true
					if item.Status != "WARN" {
						t.Fatal(item)
					}
				}
				if strings.Contains(item.Name, "Agente agy") {
					agent = true
				}
			}
			if plugin != tc.want || !agent {
				t.Fatalf("plugin=%v want %v; agy=%v", plugin, tc.want, agent)
			}
			after, err := os.ReadFile(settings)
			if err != nil || string(after) != string(data) {
				t.Fatalf("doctor modificó settings: %v", err)
			}
		})
	}
}
