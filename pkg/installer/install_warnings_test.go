package installer

import (
	"encoding/json"
	"path/filepath"
	"testing"
)

func TestInstallAnthropicWarningDefault(t *testing.T) {
	for _, tc := range []struct {
		name, warnings, want string
		setup                func(*testing.T, *Options)
	}{
		{name: "fresh", warnings: `{"cacheMisses":true}`, want: "false"},
		{name: "explicit on", warnings: `{"cacheMisses":true,"anthropicExtraUsage":true}`, want: "true"},
		{name: "explicit off", warnings: `{"cacheMisses":true,"anthropicExtraUsage":false}`, want: "false"},
		{name: "existing", warnings: `{"cacheMisses":true}`, setup: func(t *testing.T, opts *Options) {
			if err := WriteManifest(opts, "v1.36.0"); err != nil {
				t.Fatal(err)
			}
		}},
		{name: "update without manifest", warnings: `{"cacheMisses":true}`, setup: func(t *testing.T, _ *Options) {
			t.Setenv("PI_GOMEMORY_FROM_UPDATE", "1")
		}},
		{name: "reinstall after uninstall", warnings: `{"cacheMisses":true}`, setup: func(t *testing.T, opts *Options) {
			writeFile(t, UninstalledMarkerPath(opts.HomeDir), "x")
		}},
		{name: "unrecognized warnings", warnings: `null`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			opts := sandbox(t)
			t.Setenv(skipDepsEnv, "1")
			t.Setenv("PI_GOMEMORY_FROM_UPDATE", "")
			if tc.setup != nil {
				tc.setup(t, opts)
			}
			path := filepath.Join(opts.PiAgentDir, "settings.json")
			writeFile(t, path, `{"mySetting":42,"warnings":`+tc.warnings+`}`)
			if err := InstallAll(repoAssets(t), opts); err != nil {
				t.Fatal(err)
			}
			var settings struct {
				MySetting int                        `json:"mySetting"`
				Warnings  map[string]json.RawMessage `json:"warnings"`
			}
			if err := json.Unmarshal([]byte(readFile(t, path)), &settings); err != nil {
				t.Fatal(err)
			}
			if got := string(settings.Warnings["anthropicExtraUsage"]); got != tc.want {
				t.Errorf("anthropicExtraUsage = %q, se espera %q", got, tc.want)
			}
			if settings.MySetting != 42 || (tc.warnings == "null" && settings.Warnings != nil) ||
				(tc.warnings != "null" && string(settings.Warnings["cacheMisses"]) != "true") {
				t.Errorf("se modificó configuración ajena: %+v", settings)
			}
		})
	}
}
