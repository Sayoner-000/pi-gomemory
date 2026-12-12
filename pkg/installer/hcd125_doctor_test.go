package installer

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// skillsRepoItem devuelve el ítem «Skills gomemory en Pi» de RunDoctor.
func skillsRepoItem(t *testing.T, opts *Options) CheckItem {
	t.Helper()
	for _, it := range RunDoctor(opts) {
		if it.Name == "Skills gomemory en Pi" {
			return it
		}
	}
	t.Fatal("RunDoctor no devolvió el ítem «Skills gomemory en Pi»")
	return CheckItem{}
}

func TestHCD125DoctorMuestraErrorDelRepoDeSkills(t *testing.T) {
	t.Run("repositorio convertido en archivo: FAIL con la causa real", func(t *testing.T) {
		opts := sandbox(t)
		repo := SkillRepoDir(opts.HomeDir)
		writeFile(t, repo, "no soy un directorio")
		it := skillsRepoItem(t, opts)
		if it.Status != "FAIL" {
			t.Fatalf("el repositorio ilegible debe dar FAIL, dio %s: %s", it.Status, it.Details)
		}
		if !strings.Contains(it.Details, "no se pudo leer") || !strings.Contains(it.Details, repo) {
			t.Fatalf("debe decir que no pudo leer %s, dice: %q", repo, it.Details)
		}
		if strings.Contains(it.Details, "no se encontraron skills") {
			t.Fatalf("no debe diagnosticar «no se encontraron skills»: %q", it.Details)
		}
		if _, err := InspectSkillRepo(opts.PiAgentDir, opts.HomeDir); err == nil {
			t.Fatal("InspectSkillRepo debe devolver el error de lectura")
		}
	})

	t.Run("repositorio ausente: se conserva el mensaje actual", func(t *testing.T) {
		opts := sandbox(t)
		if _, err := os.Stat(filepath.Dir(SkillRepoDir(opts.HomeDir))); err == nil {
			t.Fatal("el sandbox no debe traer el repositorio de skills")
		}
		it := skillsRepoItem(t, opts)
		if it.Status != "FAIL" || it.Details != "no se encontraron skills instaladas" {
			t.Fatalf("sin repositorio: FAIL «no se encontraron skills instaladas», dio %s: %q", it.Status, it.Details)
		}
		if _, err := InspectSkillRepo(opts.PiAgentDir, opts.HomeDir); err != nil {
			t.Fatalf("un repositorio ausente no es un error de lectura: %v", err)
		}
	})
}
