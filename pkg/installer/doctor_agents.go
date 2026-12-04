package installer

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// Solo inventaría carpetas conocidas. No interpreta configuraciones ajenas ni
// ejecuta sus CLIs: presencia en disco no demuestra carga ni conectividad MCP.
func otherAgentDetails(home, bin, setup string) string {
	sources := map[string][]string{
		"claude":   {".claude/skills"},
		"codex":    {".codex/skills"},
		"agy":      {".gemini/config/skills", ".gemini/skills"},
		"opencode": {".config/opencode/skills"},
	}
	var evidence []string
	for _, rel := range sources[bin] {
		path := filepath.Join(home, filepath.FromSlash(rel))
		if _, err := os.ReadDir(path); err != nil {
			state := "no inspeccionable"
			if os.IsNotExist(err) {
				state = "sin carpeta"
			}
			evidence = append(evidence, rel+": "+state)
			continue
		}
		evidence = append(evidence, fmt.Sprintf("%s: %d carpeta con SKILL.md", rel, len(skillNames(path))))
	}
	return "MCP: desconocido (sin comprobar registro ni conexión); skills: " + strings.Join(evidence, ", ") + "; carga efectiva desconocida; CodeGraph: desconocido en este agente (el índice del proyecto no prueba su integración); orientación: mem setup-mcp --scope global --agents " + setup
}
