package installer

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestDoctorOtherAgentReadOnlyDiagnostics(t *testing.T) {
	opts := sandbox(t)
	bin := t.TempDir()
	t.Setenv("PATH", bin)
	log := filepath.Join(opts.HomeDir, "agent-executed")
	t.Setenv("AGENT_LOG", log)
	files := map[string]string{
		".claude.json":                   `{"mcpServers":{"private":{"env":{"TOKEN":"private-value"}}}}`,
		".codex/config.toml":             "[mcp_servers.private]\ncommand = 'private-value'\n",
		".gemini/settings.json":          `{"private":"private-value"}`,
		".config/opencode/opencode.json": `{"mcp":{"private":{}}}`,
		".claude/skills/mine/SKILL.md":   "private skill content",
	}
	for rel, data := range files {
		writeFile(t, filepath.Join(opts.HomeDir, rel), data)
	}
	for _, a := range otherAgents {
		path := filepath.Join(bin, a.bin)
		writeFile(t, path, "#!/bin/sh\necho executed >> \"$AGENT_LOG\"\nexit 1\n")
		if err := os.Chmod(path, 0755); err != nil {
			t.Fatal(err)
		}
	}
	count := 0
	for _, item := range RunDoctor(opts) {
		if !strings.HasPrefix(item.Name, "Agente ") {
			continue
		}
		count++
		var setup string
		for _, a := range otherAgents {
			if strings.Contains(item.Name, "Agente "+a.bin+" ") {
				setup = a.setupName
			}
		}
		for _, part := range []string{"MCP: desconocido", "CodeGraph: desconocido", "skills:", "mem setup-mcp --scope global --agents " + setup} {
			if !strings.Contains(item.Details, part) {
				t.Errorf("%s sin %q: %s", item.Name, part, item.Details)
			}
		}
		if strings.Contains(item.Details, "private-value") || strings.Contains(item.Details, "private skill content") || item.Status != "INFO" {
			t.Fatal(item)
		}
		if strings.Contains(item.Name, "claude") && !strings.Contains(item.Details, "1 carpeta con SKILL.md") {
			t.Fatal(item)
		}
	}
	if count != 4 {
		t.Fatalf("agentes: %d", count)
	}
	for rel, want := range files {
		if readFile(t, filepath.Join(opts.HomeDir, rel)) != want {
			t.Fatalf("doctor modificó %s", rel)
		}
	}
	if _, err := os.Lstat(log); !os.IsNotExist(err) {
		t.Fatal("doctor ejecutó agente externo")
	}
}
