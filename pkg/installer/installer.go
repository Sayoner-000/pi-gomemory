package installer

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

// Version es la versión del binario en curso; la fija main al arrancar.
var Version = "dev"

// BuildSource es "local" en un build de `make install DEV=1`; vacío en las
// releases oficiales. Lo fija main al arrancar (HCD-109).
var BuildSource = ""

// IsLocalBuild indica si el binario en curso es un build local.
func IsLocalBuild() bool { return BuildSource == "local" }

// Options contiene los parámetros de instalación del harness.
type Options struct {
	HomeDir     string
	PiAgentDir  string
	LocalBinDir string
}

// InstallFlags controla el comportamiento interactivo y visual de `install` y `update`.
type InstallFlags struct {
	Yes          bool
	NoWizard     bool
	Theme        string
	GlyphStyle   string
	InstallFonts *bool
	FromUpdate   bool
	// AllowDowngrade permite instalar una versión más vieja que la instalada (HCD-109).
	AllowDowngrade bool
}

// ParseInstallFlags interpreta las banderas comunes de `install` y `update`.
func ParseInstallFlags(args []string) (InstallFlags, error) {
	var f InstallFlags
	for _, a := range args {
		switch {
		case a == "--yes" || a == "-y":
			f.Yes = true
		case a == "--no-wizard":
			f.NoWizard = true
		case a == "--allow-downgrade":
			f.AllowDowngrade = true
		case a == "--fonts":
			v := true
			f.InstallFonts = &v
		case a == "--no-fonts":
			v := false
			f.InstallFonts = &v
		case strings.HasPrefix(a, "--theme="):
			v := strings.TrimSpace(strings.TrimPrefix(a, "--theme="))
			if !ValidPalette(v) {
				return f, fmt.Errorf("paleta desconocida %q (usa `pi-gomemory-setup theme --list`)", v)
			}
			f.Theme = strings.ToLower(v)
		case strings.HasPrefix(a, "--glyphs="):
			v := strings.TrimSpace(strings.TrimPrefix(a, "--glyphs="))
			if !ValidGlyphStyle(v) {
				return f, fmt.Errorf("estilo de glifos inválido %q (valores: auto, nerd, unicode)", v)
			}
			f.GlyphStyle = strings.ToLower(v)
		default:
			return f, fmt.Errorf("opción desconocida: %s", a)
		}
	}
	return f, nil
}

func DefaultOptions() (*Options, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil, fmt.Errorf("obtener home: %w", err)
	}

	binDir := filepath.Join(home, ".local", "bin")
	if v := os.Getenv("PI_GOMEMORY_BIN_DIR"); v != "" {
		abs, err := filepath.Abs(v)
		if err != nil {
			return nil, fmt.Errorf("resolver PI_GOMEMORY_BIN_DIR: %w", err)
		}
		binDir = abs
	}
	return &Options{
		HomeDir:     home,
		PiAgentDir:  filepath.Join(home, ".pi", "agent"),
		LocalBinDir: binDir,
	}, nil
}

// InstallSyncOptions son las opciones del sync de install. `update` relanza
// install con PI_GOMEMORY_SYNC_YES=1 para modo desatendido (HCD-076).
var InstallSyncOptions = SyncOptions{Yes: os.Getenv("PI_GOMEMORY_SYNC_YES") == "1"}

// InstallAll orquesta la instalación completa a partir de los recursos
// embebidos en el binario. No escribe nada en el directorio actual.
func InstallAll(assets fs.FS, opts *Options) error {
	return InstallAllWithFlags(assets, opts, InstallFlags{
		FromUpdate: os.Getenv(InstallFromUpdateEnv) == "1",
	})
}

// InstallAllWithFlags orquesta la instalación completa aplicando el asistente
// visual cuando hay terminal interactiva y no se pidió --yes/--no-wizard.
func InstallAllWithFlags(assets fs.FS, opts *Options, flags InstallFlags) error {
	// HCD-109: antes de tocar nada, nunca dejar una versión más vieja.
	if err := CheckDowngrade(opts, Version, flags.AllowDowngrade); err != nil {
		return err
	}
	freshInstall := isFreshInstall(opts.HomeDir)

	plan, err := DefaultInstallPlan(opts)
	if err != nil {
		return fmt.Errorf("leer preferencias iniciales: %w", err)
	}
	plan.FromUpdate = flags.FromUpdate
	explicitFlags := false
	if flags.Theme != "" {
		plan.Theme = flags.Theme
		explicitFlags = true
	}
	if flags.GlyphStyle != "" {
		plan.GlyphStyle = GlyphStyle(flags.GlyphStyle)
		explicitFlags = true
	}
	if flags.InstallFonts != nil {
		plan.InstallFonts = *flags.InstallFonts
		explicitFlags = true
	}

	wizardRan := false
	nonInteractive := flags.Yes || flags.NoWizard || InstallSyncOptions.Yes || os.Getenv("PI_GOMEMORY_SYNC_YES") == "1"
	if !nonInteractive {
		if tty := openTTY(); tty != nil {
			chosen, wErr := RunWizard(opts, plan, tty, os.Stdout)
			_ = tty.Close()
			if wErr != nil {
				if errors.Is(wErr, ErrWizardCancelled) {
					fmt.Printf("\n%s○ Instalación cancelada. No se ha modificado ningún archivo.%s\n", ColorWarning, ColorReset)
					return nil
				}
				return fmt.Errorf("asistente visual: %w", wErr)
			}
			plan = chosen
			wizardRan = true
		}
	}

	// Paso 1: Herramientas del meta-harness (pi, mem, codegraph, herdr).
	fmt.Printf("%s%s%s\n", ColorCyan, InstallStepToolsText(), ColorReset)
	RemoveStaleDepsTemps(opts.LocalBinDir)
	syncOpts := InstallSyncOptions
	if flags.Yes || wizardRan {
		syncOpts.Yes = true
	}
	if wizardRan && len(plan.Tools) > 0 {
		var skip []string
		for _, t := range catalogTools() {
			if !t.Required && !plan.Tools[t.Name] {
				skip = append(skip, t.Name)
			}
		}
		syncOpts.Skip = skip
	}
	in, done := syncTerminal(syncOpts)
	_, err = Sync(opts, syncOpts, in, os.Stdout)
	done()
	if err != nil {
		return fmt.Errorf("paso Herramientas: %w", err)
	}

	if err := os.Remove(UninstalledMarkerPath(opts.HomeDir)); err != nil && !os.IsNotExist(err) {
		return fmt.Errorf("retirar marca de desinstalado: %w", err)
	}

	// Paso 2: Servidores MCP y modo codemode / lite.
	if wizardRan {
		if err := SetLiteMode(opts, plan.LiteMode); err != nil {
			return fmt.Errorf("paso MCP (modo lite): %w", err)
		}
		if err := SetCodemodePreference(opts, plan.CodemodeEnabled); err != nil {
			return fmt.Errorf("paso MCP (codemode): %w", err)
		}
		fmt.Printf("%s==> [2/9] Servidores MCP configurados (lite=%v · codemode=%v)...%s\n", ColorCyan, plan.LiteMode, plan.CodemodeEnabled, ColorReset)
	} else {
		// Codemode híbrido es el valor por defecto, salvo `codemode off` (HCD-071).
		fmt.Printf("%s==> [2/9] Registrando servidores MCP (gomemory, codegraph) en modo codemode híbrido (codemode off para directo)...%s\n", ColorCyan, ColorReset)
		if err := applyCodemodeDefault(opts, os.Stdout); err != nil {
			return fmt.Errorf("paso MCP: %w", err)
		}
	}

	// Paso 3: Paleta, tema Pi y preferencias visuales (+ Nerd Fonts si aplica).
	fmt.Printf("%s==> [3/9] Instalando paleta y tema %s en Pi...%s\n", ColorCyan, plan.Theme, ColorReset)
	if err := InstallThemeByName(assets, opts.PiAgentDir, plan.Theme); err != nil {
		return fmt.Errorf("paso Tema: %w", err)
	}
	if wizardRan || explicitFlags {
		if err := WriteUIPrefs(opts.HomeDir, UIPrefs{
			Theme:        plan.Theme,
			GlyphStyle:   plan.GlyphStyle,
			InstallFonts: plan.InstallFonts,
		}); err != nil {
			return fmt.Errorf("guardar preferencias visuales: %w", err)
		}
	}

	var fontRes FontInstallResult
	if plan.InstallFonts && (wizardRan || flags.InstallFonts != nil) {
		resF, fErr := InstallBundledFontsForHome(context.Background(), opts.HomeDir)
		if fErr != nil {
			fmt.Printf("%s    ⚠ Aviso al instalar Nerd Fonts: %v%s\n", ColorWarning, fErr, ColorReset)
		} else {
			fontRes = resF
			fmt.Printf("%s    ✓ Nerd Fonts en %s (%d instaladas, %d ya presentes: JetBrainsMono, FiraCode, MesloLGS, Symbols)%s\n",
				ColorMuted, fontRes.Dir, len(fontRes.Installed), len(fontRes.AlreadyPresent), ColorReset)
		}
	}

	// HCD-085: pi-antigravity ya no se instala (riesgo de bloqueo de cuentas
	// de Google); se retira la entrada que dejaron versiones anteriores.
	fmt.Printf("%s==> [4/9] Retirando la integración Antigravity (pi-antigravity)...%s\n", ColorCyan, ColorReset)
	if err := RetireAntigravityPackage(opts.PiAgentDir, os.Stdout); err != nil {
		return fmt.Errorf("paso Retirar Antigravity: %w", err)
	}

	// HCD-097 (Q3): pi-cc-extensions ya no se instala; se retira de forma
	// transparente cualquier pin que dejaron versiones anteriores para que el
	// pie propio de pi-gomemory opere sin paquetes externos.
	fmt.Printf("%s==> [5/9] Retirando el paquete externo pi-cc-extensions...%s\n", ColorCyan, ColorReset)
	if err := RetireCCExtensionsPackage(opts.PiAgentDir, os.Stdout); err != nil {
		return fmt.Errorf("paso Retirar pi-cc-extensions: %w", err)
	}

	fmt.Printf("%s==> [6/9] Reuniendo skills de gomemory, de skills.sh (%s) y del anfitrión en %s...%s\n", ColorCyan, strings.Join(externalSkillNames(), ", "), SkillRepoSetting, ColorReset)
	// HCD-084: las skills externas se instalan o actualizan antes de reunir el
	// repositorio, que las enlaza desde ~/.agents/skills.
	res, err := installSkillsStep(assets, opts, os.Stdout)
	if err != nil {
		return fmt.Errorf("paso Skills: %w", err)
	}
	fmt.Printf("%s    ✓ %d skills embebidas y %d enlazadas del anfitrión (%d colisiones resueltas)%s\n", ColorMuted, res.Embedded, res.Linked, len(res.Collisions), ColorReset)

	fmt.Printf("%s==> [7/9] Instalando extensión TUI Status Bar y Monitor de Tokens gomemory...%s\n", ColorCyan, ColorReset)
	if err := InstallTUIExtension(assets, opts.PiAgentDir); err != nil {
		return fmt.Errorf("paso TUI Extension: %w", err)
	}
	if err := RetireResources(opts, os.Stdout); err != nil {
		return fmt.Errorf("paso TUI Extension: %w", err)
	}

	// El protocolo ya no se escribe en AGENTS.md: llega en vivo con la extensión
	// gomemory-context.ts (HCD-045). Se retira el bloque heredado solo después
	// de instalar ese reemplazo, para no perder ambos si falla (HCD-047, C-03).
	fmt.Printf("%s==> [8/9] Retirando el protocolo heredado de AGENTS.md (el contexto llega en vivo desde gomemory)...%s\n", ColorCyan, ColorReset)
	if err := retireLegacyStep(opts.PiAgentDir, os.Stdout); err != nil {
		return fmt.Errorf("paso Instrucciones: %w", err)
	}

	fmt.Printf("%s==> [9/9] Generando harness launcher pi-gomemory para Herdr...%s\n", ColorCyan, ColorReset)
	if err := InstallHarness(opts.LocalBinDir); err != nil {
		return fmt.Errorf("paso Harness: %w", err)
	}

	if err := WriteManifestWithMeta(opts, Version, plan.Theme, fontRes.Dir, fontRes.Installed); err != nil {
		return fmt.Errorf("paso Manifiesto: %w", err)
	}

	fmt.Printf("\n%s✓ Instalación completa.%s\n", ColorBrillo, ColorReset)

	PrintDoctor(RunDoctor(opts, assets))
	if freshInstall {
		printAnthropicInstallNote(opts.PiAgentDir)
	}
	return nil
}
