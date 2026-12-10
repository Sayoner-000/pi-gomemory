package installer

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// HCD-097 (Q3): install/update retira de forma transparente los pins de
// pi-cc-extensions escritos por pi-gomemory (incluido 1.0.26), ejecuta
// `pi remove`, limpia pi-cc-extensions.json y conserva con aviso cualquier
// fuente que haya añadido manualmente la persona.
func TestHCD097RetireCCExtensionsPackage(t *testing.T) {
	opts := sandbox(t)
	bin := t.TempDir()
	log := filepath.Join(bin, "pi.log")
	writeExec(t, filepath.Join(bin, "pi"), `echo "$*" >> "`+log+`"`)
	t.Setenv("PATH", bin+string(os.PathListSeparator)+os.Getenv("PATH"))

	settings := filepath.Join(opts.PiAgentDir, "settings.json")
	writeFile(t, settings, `{"theme":"gomemory","packages":["npm:pi-cc-extensions@1.0.26","npm:pi-cc-extensions@1.0.24","npm:otro-paquete@1.0.0"]}`)
	ccCfg := filepath.Join(opts.PiAgentDir, "pi-cc-extensions.json")
	writeFile(t, ccCfg, `{"enableCustomFooter":true}`)

	var out bytes.Buffer
	if err := RetireCCExtensionsPackage(opts.PiAgentDir, &out); err != nil {
		t.Fatalf("RetireCCExtensionsPackage: %v", err)
	}

	got := readFile(t, settings)
	if strings.Contains(got, "pi-cc-extensions") {
		t.Fatalf("settings.json aún contiene pi-cc-extensions:\n%s", got)
	}
	if !strings.Contains(got, "npm:otro-paquete@1.0.0") || !strings.Contains(got, `"theme": "gomemory"`) {
		t.Fatalf("se debe conservar el resto de settings.json:\n%s", got)
	}
	calls, _ := os.ReadFile(log)
	if !strings.Contains(string(calls), "remove npm:pi-cc-extensions@1.0.26") || !strings.Contains(string(calls), "remove npm:pi-cc-extensions@1.0.24") {
		t.Fatalf("debe ejecutar pi remove sobre los pins históricos; obtuve:\n%s", string(calls))
	}
	if _, err := os.Stat(ccCfg); !os.IsNotExist(err) {
		t.Fatalf("pi-cc-extensions.json debía retirarse al no quedar fuentes de pi-cc-extensions: %v", err)
	}

	// Fuente manual de la persona: se conserva con aviso y no se borra pi-cc-extensions.json.
	writeFile(t, settings, `{"packages":["npm:pi-cc-extensions@9.9.9"]}`)
	writeFile(t, ccCfg, `{"mode":"on"}`)
	out.Reset()
	if err := RetireCCExtensionsPackage(opts.PiAgentDir, &out); err != nil {
		t.Fatalf("RetireCCExtensionsPackage (manual): %v", err)
	}
	if !strings.Contains(readFile(t, settings), "npm:pi-cc-extensions@9.9.9") {
		t.Fatalf("debe conservar fuente manual de pi-cc-extensions")
	}
	if !strings.Contains(out.String(), "no lo instaló pi-gomemory") {
		t.Fatalf("debe avisar cuando conserva una fuente manual; obtuve:\n%s", out.String())
	}
	if _, err := os.Stat(ccCfg); err != nil {
		t.Fatalf("si se conserva una fuente manual, pi-cc-extensions.json no debe borrarse: %v", err)
	}

	// Catalog() ya no debe incluir pi-cc-extensions.
	for _, c := range Catalog() {
		if c.Name == "pi-cc-extensions" {
			t.Fatalf("Catalog() ya no debe incluir pi-cc-extensions")
		}
	}
}
