package installer

import (
	"context"
	"fmt"
	"io/fs"
	"os/exec"
	"strings"
	"time"
)

// One local, bounded query per doctor; unavailable/unparseable is not version 0.
func installedMemSkillVersion() string {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "mem", "version")
	cmd.WaitDelay = time.Second
	out, err := cmd.Output()
	if err != nil {
		return ""
	}
	fields := strings.Fields(string(out))
	if len(fields) == 0 {
		return ""
	}
	version := fields[len(fields)-1]
	if _, ok := skillVersionCompare(version, version); !ok {
		return ""
	}
	return version
}

func skillSourcesItem(assets fs.FS, home, installed string) CheckItem {
	item := CheckItem{Name: "Procedencia de skills de gomemory", Status: "INFO"}
	entries, err := fs.ReadDir(assets, "skills")
	if err != nil {
		item.Status = "WARN"
		item.Details = "no se pudieron leer las skills embebidas"
		return item
	}
	embedded := EmbeddedSkillsVersion(assets)
	var fallback, update, setup, unknown []string
	selected := 0
	for _, e := range entries {
		if !e.IsDir() || e.Name() == releaseSkillName {
			continue
		}
		copy, ok := selectMemSkill(home, SkillRepoDir(home), e.Name())
		if !ok {
			fallback = append(fallback, e.Name())
			continue
		}
		selected++
		if _, comparable := skillVersionCompare(copy.version, copy.version); !comparable {
			unknown = append(unknown, e.Name())
		}
		if c, comparable := skillVersionCompare(copy.version, embedded); comparable && c < 0 {
			update = append(update, e.Name())
		}
		if c, comparable := skillVersionCompare(copy.version, installed); comparable && c < 0 {
			setup = append(setup, e.Name())
		}
	}
	details := []string{fmt.Sprintf("%d copias íntegras de mem seleccionadas", selected)}
	if embedded == "" {
		details = append(details, "base embebida sin versión verificable")
	} else {
		details = append(details, "base embebida gomemory "+embedded)
	}
	if len(fallback) > 0 {
		details = append(details, "sin copia íntegra de mem; fuente elegida embebida (se conservan ediciones de Pi): "+strings.Join(fallback, ", "))
	}
	if len(unknown) > 0 {
		details = append(details, "versión no comparable: "+strings.Join(unknown, ", "))
	}
	if len(update) > 0 {
		details = append(details, "copias anteriores a la base embebida: "+strings.Join(update, ", ")+"; ejecuta mem update")
	}
	if len(setup) > 0 {
		details = append(details, "copias anteriores al mem instalado: "+strings.Join(setup, ", ")+"; ejecuta mem setup-mcp --scope global")
	}
	if len(update)+len(setup) > 0 {
		item.Status = "WARN"
	} else if len(fallback) == 0 && len(unknown) == 0 && embedded != "" {
		item.Status = "OK"
	}
	if _, err := releaseSkillContent(home, SkillRepoDir(home)); err != nil {
		details = append(details, err.Error())
	} else {
		details = append(details, "gitlab-release disponible desde mem")
	}
	item.Details = strings.Join(details, " · ")
	return item
}
