package installer

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// extStubs sustituye los paquetes de Pi por módulos mínimos para ejecutar la
// lógica de las extensiones con node sin instalar Pi.
var extStubs = map[string]string{
	"@earendil-works/pi-ai": `export const Type = new Proxy({}, { get: () => (...a) => ({ a }) });`,
	"@earendil-works/pi-coding-agent": `
export const calls = [];
export const defineTool = (t) => t;
export const createExtensionRuntime = () => ({});
export const ModelRuntime = { create: async () => { calls.push("ModelRuntime"); return {}; } };
export const createAgentSession = async () => { calls.push("createAgentSession"); throw new Error("no provider in tests"); };
export const SessionManager = { inMemory: () => ({}) };
export const SettingsManager = { inMemory: () => ({}) };
// Editor mínimo con la forma del de pi-tui: borde, línea con cursor falso y
// relleno de espacios hasta el ancho, borde. Tab llama al autocompletado.
export class CustomEditor {
	constructor(tui, theme, keybindings) { this.tui = tui; this.text = ""; this.autocompleted = 0; }
	getText() { return this.text; }
	setText(t) { this.text = t; }
	handleInput(d) {
		if (d === "\t") { this.autocompleted++; return; }
		if (d === "\x7f") { this.text = this.text.slice(0, -1); return; }
		if (d === "\r") { this.onSubmit?.(this.text); return; }
		this.text += d;
	}
	render(w) {
		const used = [...this.text].length + 1;
		return ["─".repeat(w), this.text + "\x1b[7m \x1b[27m" + " ".repeat(Math.max(0, w - used)), "─".repeat(w)];
	}
	invalidate() {}
}`,
	// truncateToWidth recorta de verdad (como pi-tui): un stub identidad ocultó
	// el defecto C-004 de la auditoría v1.9.0 (el recorte eliminaba [−]).
	"@earendil-works/pi-tui": `
const plain = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");
export const visibleWidth = (s) => [...plain(s)].length;
// pad=true rellena con espacios hasta width, como truncateToWidth de pi-tui 1.5.2.
export const truncateToWidth = (s, width, ellipsis = "…", pad = false) => {
	const chars = [...plain(s)];
	if (chars.length <= width) return pad ? s + " ".repeat(width - chars.length) : s;
	const keep = Math.max(0, width - [...ellipsis].length);
	return chars.slice(0, keep).join("") + ellipsis;
};
export const matchesKey = (data, key) => (key === "tab" ? data === "\t" : key === "enter" ? data === "\r" : false);`,
}

// runNodeExt copia las extensiones indicadas a un directorio temporal con los
// stubs y ejecuta script (ESM). Falla, no se omite, si node no está.
func runNodeExt(t *testing.T, files []string, script string) string {
	t.Helper()
	node, err := exec.LookPath("node")
	if err != nil {
		t.Fatal("node (>= 22.18) es obligatorio para las pruebas de extensiones")
	}
	dir := t.TempDir()
	for pkg, src := range extStubs {
		pdir := filepath.Join(dir, "node_modules", filepath.FromSlash(pkg))
		writeFile(t, filepath.Join(pdir, "package.json"), `{"type":"module","main":"index.js"}`)
		writeFile(t, filepath.Join(pdir, "index.js"), src)
	}
	writeFile(t, filepath.Join(dir, "package.json"), `{"type":"module"}`)
	for _, f := range files {
		writeFile(t, filepath.Join(dir, filepath.Base(f)), readAsset(t, f))
	}
	writeFile(t, filepath.Join(dir, "gomemory-splash-prompt.md"), readAsset(t, "config/splash.md"))
	writeFile(t, filepath.Join(dir, "lib", "gomemory-render.ts"), readAsset(t, "extensions/lib/gomemory-render.ts"))
	// HCD-135: status y banner importan los glifos de forma estática.
	if _, err := os.Stat(filepath.Join(dir, "gomemory-glyphs.ts")); err != nil {
		writeFile(t, filepath.Join(dir, "gomemory-glyphs.ts"), readAsset(t, "extensions/gomemory-glyphs.ts"))
	}
	writeFile(t, filepath.Join(dir, "lib", "gomemory-ui-prefs.ts"), readAsset(t, "extensions/lib/gomemory-ui-prefs.ts"))
	// HCD-151: status, tasks y context importan la subetapa de fusión.
	writeFile(t, filepath.Join(dir, "lib", "hcd-fusion.ts"), readAsset(t, "extensions/lib/hcd-fusion.ts"))
	writeFile(t, filepath.Join(dir, "test.mjs"), script)
	cmd := exec.Command(node, "test.mjs")
	cmd.Dir = dir
	cmd.Env = append(os.Environ(), "NODE_NO_WARNINGS=1")
	out, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("node falló: %v\n%s", err, out)
	}
	return strings.TrimSpace(string(out))
}
