package installer

import (
	"bytes"
	"encoding/json"
	"os"
	"strings"
	"testing"
)

// HCD-121 (H-02): sync solo informa `updated` si la versión instalada avanzó
// tras el actualizador; si termina con 0 sin avanzar, el resultado es `failed`.
func TestHCD121SyncVerifiesVersionAdvanced(t *testing.T) {
	cases := []struct {
		name, from, after, action string
	}{
		{"actualizador sin efecto", "1.0.0", "1.0.0", "failed"},
		{"actualizador que retrocede", "1.5.0", "1.0.0", "failed"},
		{"avance parcial cuenta como updated", "1.0.0", "1.5.0", "updated"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			opts := toolSandbox(t)
			bin := opts.LocalBinDir
			versionedTool(t, bin, "codegraph", c.from, "upgrade", c.after)
			fakeTool(t, bin, "pi")
			srv, _ := scriptServer(t, map[string]string{})
			withToolHooks(t, testHooks(srv))
			withTools(t, []Tool{
				{Name: "pi", Required: true, Script: srv.URL + "/pi.sh", Interp: "sh", Manual: "m"},
				{Name: "codegraph", Script: srv.URL + "/cg.sh", Interp: "sh", Manual: "manual-cg"},
			})
			withSyncProbes(t, func(*Options) []DepProbe {
				return []DepProbe{
					probeFor("pi", "1.0.0", "pi", "update"),
					probeFor("codegraph", "2.0.0", "codegraph", "upgrade"),
				}
			})
			t.Setenv(updateCheckEnv, "1")

			var out bytes.Buffer
			res, err := Sync(opts, SyncOptions{Yes: true}, strings.NewReader(""), &out)
			if err != nil {
				t.Fatalf("Sync: %v\n%s", err, out.String())
			}
			var cg SyncResult
			for _, r := range res {
				if r.Name == "codegraph" {
					cg = r
				}
			}
			if cg.Action != c.action {
				t.Fatalf("acción = %q, quería %q (%+v)\n%s", cg.Action, c.action, cg, out.String())
			}
			if c.action == "failed" {
				if cg.Error == "" || !strings.Contains(cg.Error, c.after) {
					t.Fatalf("el error debe decir en qué versión sigue codegraph: %+v", cg)
				}
				if strings.Contains(out.String(), "codegraph actualizado") {
					t.Fatalf("no debe anunciar la actualización:\n%s", out.String())
				}
				if !strings.Contains(out.String(), "manual-cg") {
					t.Fatalf("debe indicar el comando manual:\n%s", out.String())
				}
			} else if cg.To != c.after || cg.Error != "" {
				t.Fatalf("resultado de avance parcial: %+v", cg)
			}

			// La caché refleja la versión observada y sigue desactualizada
			// mientras no se alcance la publicada.
			var cache depsCache
			raw, _ := os.ReadFile(DefaultDepsCachePath(opts.PiAgentDir))
			_ = json.Unmarshal(raw, &cache)
			for _, d := range cache.Deps {
				if d.Name == "codegraph" && (d.Current != c.after || !d.Outdated()) {
					t.Fatalf("caché de codegraph: %+v", d)
				}
			}
		})
	}
}
