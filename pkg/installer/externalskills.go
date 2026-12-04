package installer

import (
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// HCD-084: skills de terceros que forman parte del combo meta-harness. Se
// instalan y actualizan desde su fuente oficial con el CLI de skills.sh
// (`npx skills`), en el directorio universal ~/.agents/skills; de ahí el
// repositorio central (~/.pi-gomemory/skills) las enlaza como al resto de
// skills del anfitrión. No van en Catalog(): no publican semver.

// ExternalSkill es una skill de skills.sh: Source es el repositorio
// (<owner>/<repo>) y Name, la skill dentro de él.
type ExternalSkill struct {
	Name   string
	Source string
	// Revision es el commit inmutable comprobado; no seguir HEAD automáticamente.
	Revision string
	Tree     string // árbol Git completo de la carpeta fijada
	// CheckoutTree permite solo una representación completa y fijada adicional
	// cuando .gitattributes del commit exige CRLF al hacer checkout.
	CheckoutTree string
}

// ExternalSkills devuelve las skills externas del meta-harness, en orden.
func ExternalSkills() []ExternalSkill {
	return []ExternalSkill{
		{Name: "impeccable", Source: "pbakaus/impeccable", Revision: "85c3eeb74b44bf31aa9a3e88f29d92eb166b41c1", Tree: "19e0d5c8a00c4e57398a3f731660ebe0435cb385", CheckoutTree: "9c17a87277154a66dfbc6a85cd2485742b975644"},
		{Name: "frontend-design", Source: "anthropics/skills", Revision: "e4bb5d960d87126ff3b3a8af1a104b7db67560ba", Tree: "d79e2a5bb4df4a386c2adcdd9ab8709bba28c3f6"},
		{Name: "playwright-cli", Source: "microsoft/playwright-cli", Revision: "dc5f4d5616ab5a28ded12fd7101a4d49bd59a820", Tree: "0cc4729ee620ed1deff6630aa439ace9c0980849"},
	}
}

// Manual es la instalación a mano de la skill.
func (s ExternalSkill) Manual() string {
	return "npx skills add " + s.Source + "@" + s.Revision + " -g -a pi -s " + s.Name + " -y"
}

// RemoveCmd es cómo retirar la skill, que uninstall conserva.
func (s ExternalSkill) RemoveCmd() string {
	return "npx skills remove " + s.Name + " -g -y"
}

// externalSkillAddArgs son los argumentos de npx para instalar una skill. Con
// `-a pi` solo se escribe ~/.agents/skills: sin -a, skills enlaza la skill en
// los directorios de decenas de agentes.
func externalSkillAddArgs(s ExternalSkill) []string {
	return []string{"-y", "skills", "add", s.Source + "@" + s.Revision, "-g", "-a", "pi", "-s", s.Name, "-y"}
}

// externalSkillUpdateArgs son los argumentos de npx para actualizar skills.
func externalSkillUpdateArgs(names []string) []string {
	args := append([]string{"-y", "skills", "update"}, names...)
	return append(args, "-g", "-y")
}

// ExternalSkillNames devuelve los nombres de las skills externas, en orden.
func ExternalSkillNames() []string { return externalSkillNames() }

func externalSkillNames() []string {
	var out []string
	for _, s := range ExternalSkills() {
		out = append(out, s.Name)
	}
	return out
}

// externalSkillDir es donde `npx skills add -g` deja la skill.
func externalSkillDir(home, name string) string {
	return filepath.Join(home, ".agents", "skills", name)
}

// ExternalSkillPresent indica si la skill está instalada en ~/.agents/skills.
func ExternalSkillPresent(home, name string) bool {
	_, err := os.Stat(filepath.Join(externalSkillDir(home, name), "SKILL.md"))
	return err == nil
}

type skillLockEntry struct {
	Source          string `json:"source"`
	SkillFolderHash string `json:"skillFolderHash"`
}

// skillLockEntries lee fuente y hash de ~/.agents/.skill-lock.json, para saber
// qué gestiona skills desde la fuente oficial y qué cambió con `skills update`.
func skillLockEntries(home string) map[string]skillLockEntry {
	out := map[string]skillLockEntry{}
	data, err := os.ReadFile(filepath.Join(home, ".agents", ".skill-lock.json"))
	if err != nil {
		return out
	}
	var lock struct {
		Skills map[string]skillLockEntry `json:"skills"`
	}
	if json.Unmarshal(data, &lock) != nil || lock.Skills == nil {
		return out
	}
	return lock.Skills
}

// ExternalSkillsResult resume una pasada de UpdateExternalSkills.
type ExternalSkillsResult struct {
	Installed []string
	Updated   []string
	// Changed son las carpetas publicadas tras verificar el contenido fijado.
	Changed []string
	Failed  []string
	// Skipped, si no está vacío, dice por qué no se hizo nada.
	Skipped string
}

// externalSkillsTimeout acota cada llamada a npx.
var externalSkillsTimeout = 2 * time.Minute

// externalSkillsTotalTimeout acota una pasada completa de UpdateExternalSkills
// para terminar antes del límite del arranque de Pi (10 min en gomemory-status.ts).
var externalSkillsTotalTimeout = 8 * time.Minute

// UpdateExternalSkills verifica las skills presentes e instala la revisión
// fijada cuando falta o no coincide. Nunca falla: avisa en out con el comando manual y
// sigue. Se omite desinstalado, en modo lite y con PI_GOMEMORY_SKIP_DEPS.
func UpdateExternalSkills(opts *Options, out io.Writer) ExternalSkillsResult {
	var res ExternalSkillsResult
	names := strings.Join(externalSkillNames(), " y ")
	switch lite, _ := GetLiteStatus(opts.HomeDir); {
	case IsUninstalled(opts.HomeDir):
		res.Skipped = "pi-gomemory está desinstalado"
	case SkipDepsRequested():
		res.Skipped = skipDepsEnv
	case lite:
		res.Skipped = "modo lite"
	}
	if res.Skipped != "" {
		fmt.Fprintf(out, "%s    · %s: no se comprueban las skills externas (%s)%s\n", ColorMuted, res.Skipped, names, ColorReset)
		return res
	}
	if _, err := exec.LookPath("npx"); err != nil {
		res.Skipped = "npx no está en el PATH"
		fmt.Fprintf(out, "%s    ⚠ npx no está en el PATH: no se instalan ni actualizan %s. Instala Node.js y ejecuta:%s\n", ColorWarning, names, ColorReset)
		for _, s := range ExternalSkills() {
			fmt.Fprintf(out, "%s      %s%s\n", ColorWarning, s.Manual(), ColorReset)
		}
		return res
	}

	deadline := time.Now().Add(externalSkillsTotalTimeout)
	for _, s := range ExternalSkills() {
		remaining := time.Until(deadline)
		if remaining > externalSkillsTimeout {
			remaining = externalSkillsTimeout
		}
		if remaining > 0 && verifiedExternalSkill(opts.HomeDir, s) {
			res.Updated = append(res.Updated, s.Name)
			fmt.Fprintf(out, "    ✓ %s conserva revisión verificada %s\n", s.Name, s.Revision)
			continue
		}
		var err error
		if remaining <= 0 {
			err = fmt.Errorf("tiempo máximo agotado")
		} else {
			err = installVerifiedExternal(opts, s, remaining)
		}
		if err != nil {
			res.Failed = append(res.Failed, s.Name)
			fmt.Fprintf(out, "    ⚠ %s: verificación fallida; se conserva la copia anterior (%v). %s\n", s.Name, err, s.Manual())
			continue
		}
		res.Installed = append(res.Installed, s.Name)
		res.Changed = append(res.Changed, s.Name)
		fmt.Fprintf(out, "    ✓ %s instalada y verificada en %s\n", s.Name, s.Revision)
	}
	return res
}

// externalSkillsItem informa en doctor si las skills externas están en
// ~/.agents/skills. Solo lee.
func externalSkillsItem(home string) CheckItem {
	const name = "Skills externas"
	var missing []string
	for _, s := range ExternalSkills() {
		if !ExternalSkillPresent(home, s.Name) {
			missing = append(missing, s.Name)
		}
	}
	if len(missing) > 0 {
		return CheckItem{Name: name, Status: "WARN", Details: fmt.Sprintf("faltan %s en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)", strings.Join(missing, ", "))}
	}
	return CheckItem{Name: name, Status: "OK", Details: strings.Join(externalSkillNames(), ", ") + " desde skills.sh en ~/.agents/skills"}
}

// externalSkillsStampFile guarda cuándo se revisaron por última vez.
const externalSkillsStampFile = "pi-gomemory-skills-update.json"

// externalSkillsTTL espacia la revisión del arranque de Pi.
const externalSkillsTTL = 24 * time.Hour

type externalSkillsStamp struct {
	CheckedAt time.Time `json:"checked_at"`
}

// ExternalSkillsDue indica si toca revisar las skills externas: sin marca,
// con una marca de hace 24 h o más, o con una marca del futuro.
func ExternalSkillsDue(piAgentDir string, now time.Time) bool {
	data, err := os.ReadFile(filepath.Join(piAgentDir, externalSkillsStampFile))
	if err != nil {
		return true
	}
	var st externalSkillsStamp
	if json.Unmarshal(data, &st) != nil || st.CheckedAt.IsZero() {
		return true
	}
	return now.Sub(st.CheckedAt) >= externalSkillsTTL || now.Before(st.CheckedAt)
}

func writeExternalSkillsStamp(piAgentDir string, now time.Time) {
	if data, err := json.Marshal(externalSkillsStamp{CheckedAt: now}); err == nil {
		_ = os.MkdirAll(piAgentDir, 0o755)
		_ = writeFileAtomic(filepath.Join(piAgentDir, externalSkillsStampFile), data, 0o644)
	}
}

// installSkillsStep es el paso [6/9] de install: primero las skills externas
// (que quedan en ~/.agents/skills) y después el repositorio central, que las
// enlaza junto a las embebidas.
func installSkillsStep(assets fs.FS, opts *Options, out io.Writer) (SkillRepoResult, error) {
	UpdateExternalSkills(opts, out)
	writeExternalSkillsStamp(opts.PiAgentDir, time.Now())
	return InstallSkills(assets, opts)
}

// RunSkillsUpdate implementa `pi-gomemory-setup skills-update [--if-due]`:
// instala o actualiza las skills externas y vuelve a reunir el repositorio
// central. Con --if-due (arranque de Pi) solo actúa una vez cada 24 h y
// respeta PI_GOMEMORY_NO_UPDATE_CHECK. Si algo cambió lo dice en stdout; el
// progreso va a stderr.
func RunSkillsUpdate(assets fs.FS, opts *Options, args []string, stdout, stderr io.Writer) int {
	ifDue := false
	for _, a := range args {
		if a != "--if-due" {
			fmt.Fprintf(stderr, "opción desconocida para skills-update: %s\nUso: pi-gomemory-setup skills-update [--if-due]\n", a)
			return 2
		}
		ifDue = true
	}
	now := time.Now()
	if ifDue {
		if UpdateCheckDisabled() || !ExternalSkillsDue(opts.PiAgentDir, now) {
			return 0
		}
		// Se marca antes de salir a la red: dos arranques seguidos no repiten.
		writeExternalSkillsStamp(opts.PiAgentDir, now)
	}
	res := UpdateExternalSkills(opts, stderr)
	if ifDue && len(res.Failed) > 0 {
		// Si falló o agotó el tiempo, borra la marca para reintentar en el próximo arranque.
		_ = os.Remove(filepath.Join(opts.PiAgentDir, externalSkillsStampFile))
	} else if !ifDue {
		writeExternalSkillsStamp(opts.PiAgentDir, now)
	}
	if res.Skipped != "" {
		return 0
	}
	if _, err := InstallSkills(assets, opts); err != nil {
		fmt.Fprintf(stderr, "Error sincronizando skills: %v\n", err)
		return 1
	}
	if len(res.Changed) > 0 {
		fmt.Fprintf(stdout, "Skills externas actualizadas: %s. Usa /reload en Pi para cargarlas.\n", strings.Join(res.Changed, ", "))
	}
	return 0
}
