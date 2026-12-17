// Package cli implementa los comandos de pi-gomemory-setup. El paquete main de
// la raíz solo aporta los assets embebidos y las variables de -ldflags.
package cli

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"maps"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"syscall"
	"time"

	"golang.org/x/term"

	"pi-gomemory/pkg/installer"
	"pi-gomemory/pkg/tui"
)

// version y buildSource llegan desde main (-X main.version, -X main.buildSource).
// buildSource vale "local" en los builds de `make install DEV=1`; vacío en las
// releases oficiales (HCD-109).
var (
	version     = "dev"
	buildSource = ""
)

// EmbeddedAssets son skills, extensiones, temas y config embebidos en main.
var EmbeddedAssets fs.FS

// versionLine es la salida de `version`; con verbose añade el origen del build.
// Sin opciones no cambia: la leen el banner y el launcher.
func versionLine(verbose bool) string {
	if !verbose {
		return version
	}
	if buildSource == "local" {
		return version + " (build local)"
	}
	return version + " (release oficial)"
}

// Run ejecuta pi-gomemory-setup con os.Args.
func Run(assets fs.FS, ver, source string) {
	EmbeddedAssets, version, buildSource = assets, ver, source
	installer.Version = version
	installer.BuildSource = buildSource
	opts, err := installer.DefaultOptions()
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error obteniendo rutas base: %v\n", err)
		os.Exit(1)
	}

	if len(os.Args) < 2 || os.Args[1] == "install" {
		var installArgs []string
		if len(os.Args) > 2 {
			installArgs = os.Args[2:]
		}
		flags, err := installer.ParseInstallFlags(installArgs)
		if err != nil {
			fmt.Fprintf(os.Stderr, "%s✗ %v%s\n", installer.ColorError, err, installer.ColorReset)
			os.Exit(2)
		}
		flags.FromUpdate = os.Getenv(installer.InstallFromUpdateEnv) == "1"
		if err := installer.InstallAllWithFlags(EmbeddedAssets, opts, flags); err != nil {
			fmt.Fprintf(os.Stderr, "\n%s✗ Falló la instalación: %v%s\n", installer.ColorError, err, installer.ColorReset)
			os.Exit(1)
		}
		return
	}

	cmd := os.Args[1]
	switch cmd {
	case "doctor", "status", "check":
		if code := runDoctorCmd(opts, os.Args[2:], os.Stdout, os.Stderr); code != 0 {
			os.Exit(code)
		}
	case "claude-usage", "claude.usage":
		summary, err := installer.FetchClaudeUsage("")
		if err != nil {
			fmt.Fprintf(os.Stderr, "{\"error\": %q}\n", err.Error())
			os.Exit(1)
		}
		data, _ := json.MarshalIndent(summary, "", "  ")
		fmt.Println(string(data))
		return
	case "anthropic-usage":
		usage, err := installer.FetchAnthropicUsage(opts.PiAgentDir)
		if err != nil {
			fmt.Fprintf(os.Stderr, "{\"error\": %q}\n", err.Error())
			os.Exit(1)
		}
		data, _ := json.MarshalIndent(usage, "", "  ")
		fmt.Println(string(data))
		return
	case "codex-usage":
		usage, err := installer.FetchCodexUsage(opts.PiAgentDir)
		if err != nil {
			fmt.Fprintf(os.Stderr, "{\"error\": %q}\n", err.Error())
			os.Exit(1)
		}
		data, _ := json.MarshalIndent(usage, "", "  ")
		fmt.Println(string(data))
		return
	case "theme-sync-herdr":
		// Internal bridge for the native Pi selector. Pi owns its settings.
		if len(os.Args) != 3 || !installer.ValidPalette(os.Args[2]) {
			fmt.Fprintln(os.Stderr, "Paleta no válida para Herdr")
			os.Exit(1)
		}
		if err := syncThemeToHerdr(opts.HomeDir, os.Args[2], os.Stdout); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
	case "theme":
		if err := runThemeCmd(opts, os.Args[2:], os.Stdout); err != nil {
			fmt.Fprintf(os.Stderr, "Error en theme: %v\n", err)
			os.Exit(1)
		}
	case "fonts":
		if err := runFontsCmd(opts, os.Args[2:], os.Stdout); err != nil {
			fmt.Fprintf(os.Stderr, "Error en fonts: %v\n", err)
			os.Exit(1)
		}
	case "mcp":
		if err := installer.InstallMCPServersForOptions(opts); err != nil {
			fmt.Fprintf(os.Stderr, "Error configurando MCP: %v\n", err)
			os.Exit(1)
		}
		if installer.IsLiteMode(opts.HomeDir) {
			fmt.Println("✓ Servidor MCP gomemory registrado en Pi (modo lite activo).")
		} else {
			fmt.Println("✓ Servidores MCP gomemory y codegraph registrados en Pi.")
		}
	case "codemode":
		if err := runCodemode(opts, os.Args[2:], os.Stdout); err != nil {
			fmt.Fprintf(os.Stderr, "Error en codemode: %v\n", err)
			os.Exit(1)
		}
	case "lite":
		sub := "status"
		if len(os.Args) > 2 {
			sub = os.Args[2]
		}
		switch sub {
		case "on":
			if err := installer.SetLiteMode(opts, true); err != nil {
				fmt.Fprintf(os.Stderr, "Error activando modo lite: %v\n", err)
				os.Exit(1)
			}
			fmt.Println("✓ Modo liviano activado: solo gomemory queda en mcp.json (sin codegraph).")
		case "off":
			if err := installer.SetLiteMode(opts, false); err != nil {
				fmt.Fprintf(os.Stderr, "Error desactivando modo lite: %v\n", err)
				os.Exit(1)
			}
			fmt.Println("✓ Modo liviano desactivado: gomemory y codegraph restaurados en mcp.json.")
		case "status":
			enabled, err := installer.GetLiteStatus(opts.HomeDir)
			if err != nil {
				fmt.Fprintf(os.Stderr, "Error leyendo estado lite: %v\n", err)
				os.Exit(1)
			}
			if enabled {
				fmt.Println("lite: on")
			} else {
				fmt.Println("lite: off")
			}
		default:
			fmt.Fprintf(os.Stderr, "Uso: pi-gomemory-setup lite [on|off|status]\n")
			os.Exit(2)
		}
	case "plugin":
		if err := installer.RetireCCExtensionsPackage(opts.PiAgentDir, os.Stdout); err != nil {
			fmt.Fprintf(os.Stderr, "Error retirando pi-cc-extensions: %v\n", err)
			os.Exit(1)
		}
		fmt.Println("✓ Paquete externo pi-cc-extensions retirado (pi-gomemory usa su pie propio).")
	case "skills", "skills-sync":
		if code := runSkillsSync(opts, cmd, os.Args[2:], os.Stdout, os.Stderr); code != 0 {
			os.Exit(code)
		}
	case "skills-update":
		if code := installer.RunSkillsUpdate(EmbeddedAssets, opts, os.Args[2:], os.Stdout, os.Stderr); code != 0 {
			os.Exit(code)
		}
	case "profile":
		if code := installer.RunProfile(opts, os.Args[2:], os.Stdin, os.Stdout, os.Stderr); code != 0 {
			os.Exit(code)
		}
	case "thinking-default":
		// HCD-112: el lanzador lo ejecuta antes de abrir Pi para arrancar con Ctrl+T plegado.
		if err := installer.ApplyThinkingDefault(opts.PiAgentDir); err != nil {
			fmt.Fprintf(os.Stderr, "Error fijando el razonamiento compacto: %v\n", err)
			os.Exit(1)
		}
	case "harness":
		if err := installer.InstallHarness(opts.LocalBinDir); err != nil {
			fmt.Fprintf(os.Stderr, "Error generando harness launcher: %v\n", err)
			os.Exit(1)
		}
		fmt.Println("✓ Launcher pi-gomemory instalado.")
	case "render-context":
		if code := tui.RunRenderContext(os.Args[2:], os.Stdin, os.Stdout, os.Stderr); code != 0 {
			os.Exit(code)
		}
	case "render-diff":
		if code := tui.RunRenderDiff(os.Args[2:], os.Stdin, os.Stdout, os.Stderr); code != 0 {
			os.Exit(code)
		}
	case "render-mermaid":
		if code := tui.RunRenderMermaid(os.Args[2:], os.Stdin, os.Stdout, os.Stderr); code != 0 {
			os.Exit(code)
		}
	case "version", "-v", "--version":
		fmt.Println(versionLine(len(os.Args) > 2 && (os.Args[2] == "--verbose" || os.Args[2] == "-V")))
	case "deps-refresh":
		installer.RefreshDeps(installer.DefaultDepProbes(version, opts.PiAgentDir),
			installer.DefaultDepsCachePath(opts.PiAgentDir), time.Now())
	case "deps-status":
		if n := installer.FormatDepsNotice(installer.DepsStatusFor(installer.DefaultDepsCachePath(opts.PiAgentDir),
			installer.DefaultDepProbes(version, opts.PiAgentDir))); n != "" {
			fmt.Fprint(os.Stderr, n)
			os.Exit(10)
		}
	case "deps-update":
		if code := installer.RunDepsUpdate(installer.DefaultDepsCachePath(opts.PiAgentDir),
			installer.DefaultDepProbes(version, opts.PiAgentDir), os.Stdout, os.Stderr); code != 0 {
			os.Exit(code)
		}
	case "sync":
		if code := installer.RunSync(opts, os.Args[2:], os.Stdout, os.Stderr); code != 0 {
			os.Exit(code)
		}
	case "components":
		if code := runComponents(opts, os.Args[2:], os.Stdout, os.Stderr); code != 0 {
			os.Exit(code)
		}
	case "deps-install":
		if code := installer.RunDepsInstall(opts, os.Args[2:], os.Stdout, os.Stderr); code != 0 {
			os.Exit(code)
		}
	case "auto-update":
		// HCD-109: el launcher lo ejecuta antes de abrir Pi.
		os.Exit(installer.RunAutoUpdate(installer.DefaultDepProbes(version, opts.PiAgentDir),
			installer.DefaultDepsCachePath(opts.PiAgentDir), time.Now(), os.Stdout, os.Stderr))
	case "check-downgrade":
		// HCD-109: make install lo ejecuta antes de copiar el binario.
		allow := len(os.Args) > 2 && os.Args[2] == "--allow-downgrade"
		if err := installer.CheckDowngrade(opts, version, allow); err != nil {
			fmt.Fprintf(os.Stderr, "%s✗ %v%s\n", installer.ColorError, err, installer.ColorReset)
			os.Exit(1)
		}
	case "check-update":
		res := installer.CheckUpdate(version, installer.UpdateCheckConfig{
			CachePath: installer.DefaultUpdateCachePath(opts.PiAgentDir),
			BaseURL:   installer.DefaultReleasesBaseURL,
		})
		if n := res.Notice(); n != "" {
			fmt.Fprintln(os.Stderr, n)
		}
	case "update":
		flags, err := installer.ParseInstallFlags(os.Args[2:])
		if err != nil {
			fmt.Fprintf(os.Stderr, "%s✗ %v%s\n", installer.ColorError, err, installer.ColorReset)
			os.Exit(2)
		}
		flags.FromUpdate = true
		if err := runUpdateWithFlags(opts, flags, defaultUpdateDeps(opts)); err != nil {
			fmt.Fprintf(os.Stderr, "%s✗ Falló la actualización: %v%s\n", installer.ColorError, err, installer.ColorReset)
			os.Exit(1)
		}
	case "uninstall":
		flags := installer.UninstallFlags{}
		for _, a := range os.Args[2:] {
			switch a {
			case "--dry-run":
				flags.DryRun = true
			case "--yes", "-y":
				flags.Yes = true
			case "--verbose", "-v":
				flags.Verbose = true
			case "--packages":
				flags.Packages = true
			case "--self":
				flags.Self = true
			default:
				fmt.Fprintf(os.Stderr, "Opción desconocida para uninstall: %s\n", a)
				os.Exit(2)
			}
		}
		if err := installer.Uninstall(EmbeddedAssets, opts, flags, os.Stdout); err != nil {
			fmt.Fprintf(os.Stderr, "%s✗ %v%s\n", installer.ColorError, err, installer.ColorReset)
			os.Exit(1)
		}
	case "help", "-h", "--help":
		printHelp()
	default:
		fmt.Fprintf(os.Stderr, "Comando desconocido: %s\n\n", cmd)
		printHelp()
		os.Exit(1)
	}
}

// skillsDriftExit es la salida de `skills-sync --check` con skills desfasadas,
// la misma que usa `deps-status` para «hay algo desactualizado» (HCD-080).
const skillsDriftExit = 10

// runSkillsSync implementa `skills`/`skills-sync [--check]`. Con --check solo
// compara el repositorio central con las skills vigentes (las de `mem` o las
// embebidas): 0 si está al día, 10 y la lista si no. Sin --check sincroniza.
func runSkillsSync(opts *installer.Options, cmd string, args []string, out, errOut io.Writer) int {
	check, restore := false, false
	var names []string
	for _, a := range args {
		switch {
		case a == "--check":
			check = true
		case a == "--restore":
			restore = true
		case restore && !strings.HasPrefix(a, "-"):
			names = append(names, a)
		default:
			fmt.Fprintf(errOut, "opción desconocida para %s: %s (admite --check o --restore <skill>…)\n", cmd, a)
			return 2
		}
	}
	if restore {
		if check || len(names) == 0 {
			fmt.Fprintf(errOut, "uso: pi-gomemory-setup %s --restore <skill> [<skill>…]\n", cmd)
			return 2
		}
		if err := installer.RestoreSkills(EmbeddedAssets, opts, names); err != nil {
			fmt.Fprintf(errOut, "No se repusieron las skills: %v\n", err)
			if errors.Is(err, installer.ErrUnknownSkill) {
				return 2
			}
			return 1
		}
		fmt.Fprintf(out, "✓ Repuestas desde la versión vigente de gomemory: %s. Usa /reload en Pi para cargarlas.\n", strings.Join(names, ", "))
		return 0
	}
	if check {
		drift, err := installer.SkillRepoDrift(EmbeddedAssets, opts.HomeDir)
		if err != nil {
			fmt.Fprintf(errOut, "Error comprobando skills: %v\n", err)
			return 1
		}
		edited, err := installer.SkillRepoEdited(EmbeddedAssets, opts.HomeDir)
		if err != nil {
			fmt.Fprintf(errOut, "Error comprobando skills: %v\n", err)
			return 1
		}
		if len(drift) > 0 {
			fmt.Fprintf(errOut, "skills de gomemory desfasadas en %s: %s. Ejecuta pi-gomemory-setup skills-sync\n", installer.SkillRepoSetting, strings.Join(drift, ", "))
		}
		// Q1: las editadas no se sobrescriben; se informa cómo reponerlas.
		if len(edited) > 0 {
			fmt.Fprintf(errOut, "skills de gomemory editadas localmente y desfasadas respecto a mem: %s. Ejecuta pi-gomemory-setup skills-sync --restore %s\n", strings.Join(edited, ", "), strings.Join(edited, " "))
		}
		if len(drift)+len(edited) > 0 {
			return skillsDriftExit
		}
		return 0
	}
	res, err := installer.InstallSkills(EmbeddedAssets, opts)
	if err != nil {
		fmt.Fprintf(errOut, "Error sincronizando skills: %v\n", err)
		return 1
	}
	if cmd == "skills" {
		fmt.Fprintf(out, "✓ %d skills de gomemory y %d del anfitrión en %s (%d colisiones resueltas).\n", res.Embedded, res.Linked, installer.SkillRepoSetting, len(res.Collisions))
		for _, c := range res.Collisions {
			fmt.Fprintf(out, "    %s: gana %s, se omite %s\n", c.Name, c.Winner, c.Loser)
		}
	}
	return 0
}

// runComponents implementa `components --names | --json` (HCD-076): --names
// lista los tool del catálogo sin red; --json refresca a la fuerza y
// devuelve el estado de todo el catálogo.
func runComponents(opts *installer.Options, args []string, stdout, stderr io.Writer) int {
	if len(args) != 1 || (args[0] != "--names" && args[0] != "--json") {
		fmt.Fprintln(stderr, "Uso: pi-gomemory-setup components --names | --json")
		return 2
	}
	if args[0] == "--names" {
		for _, n := range installer.ToolNames() {
			fmt.Fprintln(stdout, n)
		}
		return 0
	}
	installer.PrependToolDirs(opts)
	if err := installer.WriteComponentsJSON(stdout, installer.DefaultDepProbes(version, opts.PiAgentDir),
		installer.DefaultDepsCachePath(opts.PiAgentDir), time.Now()); err != nil {
		fmt.Fprintf(stderr, "✗ %v\n", err)
		return 1
	}
	return 0
}

func printHelp() {
	fmt.Printf("%spi-gomemory-setup%s — Instalador de pi-gomemory para Pi Coding Agent\n\n", installer.ColorBrillo, installer.ColorReset)
	fmt.Println("Uso:")
	fmt.Println("  pi-gomemory-setup [install] [--yes] [--no-wizard] [--theme=<paleta>] [--glyphs=<auto|nerd|unicode>] [--fonts|--no-fonts]")
	fmt.Println("                                Instalación completa con asistente visual interactivo (o desatendida con --yes)")
	fmt.Println("  pi-gomemory-setup anthropic-usage  Límites del plan de Anthropic (sesión y semana) en JSON")
	fmt.Println("  pi-gomemory-setup codex-usage      Límites del plan de OpenAI Codex (5 horas y semana) en JSON")
	fmt.Println("  pi-gomemory-setup doctor [--json] [--fix] [--only=memories,codegraph,skills,harness]")
	fmt.Println("                                Diagnóstico y remediación segura de memorias, CodeGraph, skills y meta-harness")
	fmt.Println("  pi-gomemory-setup mcp         Registra los servidores MCP (gomemory y codegraph)")
	fmt.Println("  pi-gomemory-setup codemode <on|off|status>  Activa/desactiva el modo codemode híbrido en Pi y MCP")
	fmt.Println("  pi-gomemory-setup theme [nombre]                      Aplica una paleta en Pi y recarga Herdr si está activo")
	fmt.Println("  pi-gomemory-setup theme --list                       Lista las nueve paletas de Pi")
	fmt.Println("  pi-gomemory-setup fonts [install|status] Instala las 4 Nerd Fonts embebidas (JetBrainsMono, FiraCode, MesloLGS, Symbols)")
	fmt.Println("  pi-gomemory-setup plugin      Retira pi-cc-extensions si lo instaló pi-gomemory (Pi usa el pie y las extensiones propias)")
	fmt.Println("  pi-gomemory-setup skills      Reúne las skills de gomemory y del anfitrión en ~/.pi-gomemory/skills")
	fmt.Println("  pi-gomemory-setup skills-sync Sincroniza el repositorio central y purga copias legadas")
	fmt.Println("  pi-gomemory-setup skills-sync --check  Solo comprueba: sale con 10 si hay skills desfasadas (p. ej. tras mem update)")
	fmt.Println("  pi-gomemory-setup skills-sync --restore <skill>…  Repone skills de gomemory editadas localmente")
	fmt.Println("  pi-gomemory-setup skills-update [--if-due]  Instala o actualiza desde skills.sh (npx skills) las skills externas")
	fmt.Println("                                " + strings.Join(installer.ExternalSkillNames(), ", ") + "; con --if-due, como mucho una vez cada 24 h (arranque de Pi)")
	fmt.Println("                                gitlab-release se sincroniza desde gomemory, sin copia embebida en Pi")
	fmt.Println("  pi-gomemory-setup profile export  Exporta preferencias permitidas y referencias gestionadas en JSON")
	fmt.Println("  pi-gomemory-setup profile import  Importa JSON de stdin sin copiar archivos ni sobrescribir colisiones")
	fmt.Println("  pi-gomemory-setup harness     Instala el launcher pi-gomemory en ~/.local/bin")
	fmt.Println("                                Al arrancar deja la compresión de contexto de mem en max si el proyecto no eligió")
	fmt.Println("                                otro nivel; PI_GOMEMORY_COMPRESSION_DEFAULT=1 lo desactiva")
	fmt.Println("  pi-gomemory-setup render-context [--width=N] [--no-color]  Panel de /context a partir de JSON por stdin")
	fmt.Println("  pi-gomemory-setup render-diff [--mode=auto|split|unified] [--width=N] [--max-lines=N]  Diff de edit/write a partir de JSON por stdin")
	fmt.Println("  pi-gomemory-setup render-mermaid [--width=N] [--palette=JSON]  Diagrama Mermaid en texto a partir de stdin")
	fmt.Println("                                Motores de la TUI: los usan las extensiones; aceptan los colores del tema (palette)")
	fmt.Println("  pi-gomemory-setup version [--verbose]  Muestra la versión instalada (--verbose: release oficial o build local)")
	fmt.Println("  pi-gomemory-setup check-update  Avisa si hay una release nueva (caché de 24 h)")
	fmt.Println("  pi-gomemory-setup update [--yes] [--no-wizard] [--allow-downgrade] [--theme=<paleta>] [--glyphs=<auto|nerd|unicode>] [--fonts|--no-fonts]")
	fmt.Println("                                Descarga la última release, verifica SHA256SUMS, reinstala y comprueba binario y manifiesto (--yes para desatendido)")
	fmt.Println("  pi-gomemory-setup auto-update  Lo ejecuta el launcher: instala sin preguntar las versiones nuevas por su canal oficial")
	fmt.Println("  pi-gomemory-setup check-downgrade [--allow-downgrade]  Falla si ya hay instalada una versión más nueva (lo usa make install)")
	fmt.Println("  pi-gomemory-setup sync [--yes] [--json] [--only=a,b | --skip=c]")
	fmt.Println("                                Instala lo que falta y actualiza lo desactualizado de " + installer.ToolNamesText())
	fmt.Println("  pi-gomemory-setup components --names | --json  Lista los componentes del meta-harness y su estado")
	fmt.Println("  pi-gomemory-setup deps-refresh  Consulta las últimas versiones de pi-gomemory y sus dependencias")
	fmt.Println("  pi-gomemory-setup deps-status   Muestra lo desactualizado según la última consulta (sale con 10)")
	fmt.Println("  pi-gomemory-setup deps-update   Actualiza los componentes desactualizados")
	fmt.Println("  pi-gomemory-setup uninstall [--dry-run] [--yes] [--verbose] [--packages] [--self]")
	fmt.Println("                                Retira lo instalado por pi-gomemory; conserva la memoria de gomemory")
}

// codemodeNote describe el perfil híbrido con la lista de tools directas
// derivada de CodemodeMCPServers, para que no se desfase (HCD-044).
func codemodeNote() string {
	servers := installer.CodemodeMCPServers()
	var direct []string
	direct = append(direct, slices.Sorted(maps.Keys(servers["gomemory"].ToolExposure))...)
	return "Nota: el modo por defecto de install y update es codemode híbrido; `codemode off` vuelve al modo directo (gomemory y codegraph en exposure \"direct\") y la elección se recuerda en install y update. En modo codemode híbrido, Pi habilita +codemode (sandbox QuickJS para paralelizar llamadas y filtrar salidas >20 KB antes de entrar al contexto) y pasa gomemory a exposure \"codemode\", manteniendo direct las herramientas de protocolo y consulta diaria (" +
		strings.Join(direct, ", ") + "). El resto sigue disponible a través de la tool codemode."
}

func runCodemode(opts *installer.Options, args []string, out io.Writer) error {
	piAgentDir := opts.PiAgentDir
	sub := "status"
	if len(args) > 0 {
		sub = args[0]
	}
	note := codemodeNote()

	switch sub {
	case "on":
		if err := installer.SetCodemodePreference(opts, true); err != nil {
			return err
		}
		fmt.Fprintln(out, "✓ Modo codemode híbrido activado (settings.json + mcp.json). Es el valor por defecto; vuelve al modo directo con `codemode off`.")
		fmt.Fprintln(out, note)
		return nil
	case "off":
		if err := installer.SetCodemodePreference(opts, false); err != nil {
			return err
		}
		fmt.Fprintln(out, "✓ Modo codemode desactivado (+codemode retirado y MCP restaurado a exposure \"direct\"). install y update respetarán esta elección; vuelve al híbrido con `codemode on`.")
		return nil
	case "status":
		st, err := installer.GetCodemodeStatus(piAgentDir)
		if err != nil {
			return err
		}
		state := "off"
		if st.Enabled {
			state = "on"
		} else if st.Partial {
			state = "parcial"
		}
		fmt.Fprintf(out, "codemode: %s (settings=%v, mcp=%v)\n", state, st.SettingsEnabled, st.MCPEnabled)
		if st.Partial {
			fmt.Fprintln(out, installer.CodemodePartialHint())
		}
		fmt.Fprintln(out, note)
		return nil
	case "help", "-h", "--help":
		fmt.Fprintln(out, "Uso: pi-gomemory-setup codemode <on|off|status>")
		fmt.Fprintln(out, note)
		return nil
	default:
		return fmt.Errorf("subcomando desconocido para codemode: %q (usa: on | off | status)", sub)
	}
}

// updateDeps son las dependencias externas de runUpdate. En producción son
// siempre las reales (defaultUpdateDeps); solo las pruebas de Go las sustituyen,
// sin variables de entorno ni opciones en el binario (HCD-035, Q8).
type updateDeps struct {
	executable func() (string, error)
	apiURL     string
	baseURL    string
	// download sustituye el binario por la release verificada (SHA256SUMS).
	download func(cfg installer.UpdateConfig) error
	// run relanza `install` con el binario nuevo y los argumentos dados.
	run func(exe string, args, env []string) error
	// installedVersion lee `<exe> version` para comprobar el resultado (HCD-109).
	installedVersion func(exe string) (string, error)
	// outdated lista los componentes que siguen desactualizados tras el update.
	outdated func(latest string) []installer.DepState
	// sync reconcilia los tool cuando pi-gomemory ya está al día (HCD-076).
	sync func() error
	// skills instala o actualiza las skills externas tras sync (HCD-084).
	skills func() error
	out    io.Writer
}

func defaultUpdateDeps(opts *installer.Options) updateDeps {
	return updateDeps{
		executable: os.Executable,
		apiURL:     installer.DefaultReleasesAPI,
		baseURL:    installer.DefaultReleasesBaseURL,
		download:   installer.DownloadAndReplace,
		run: func(exe string, args, env []string) error {
			return installChildCmd(exe, env, args...).Run()
		},
		installedVersion: func(exe string) (string, error) {
			ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
			defer cancel()
			out, err := exec.CommandContext(ctx, exe, "version").Output()
			return strings.TrimSpace(string(out)), err
		},
		outdated: func(latest string) []installer.DepState {
			var out []installer.DepState
			for _, s := range installer.DepsStatusFor(installer.DefaultDepsCachePath(opts.PiAgentDir), installer.DefaultDepProbes(latest, opts.PiAgentDir)) {
				if s.Name != "pi-gomemory" {
					out = append(out, s)
				}
			}
			return out
		},
		sync: func() error {
			if code := installer.RunSync(opts, []string{"--yes"}, os.Stdout, os.Stderr); code != 0 {
				return fmt.Errorf("sync terminó con código %d", code)
			}
			return nil
		},
		skills: func() error {
			if code := installer.RunSkillsUpdate(EmbeddedAssets, opts, nil, os.Stdout, os.Stdout); code != 0 {
				return fmt.Errorf("skills-update terminó con código %d", code)
			}
			return nil
		},
		out: os.Stdout,
	}
}

// installChildCmd es el `install` que relanza update. No hereda la entrada
// estándar: con `curl | bash` sería el resto del script (HCD-062, C-10).
func installChildCmd(exe string, env []string, args ...string) *exec.Cmd {
	cmd := exec.Command(exe, append([]string{"install"}, args...)...)
	cmd.Env = append(env, installer.InstallFromUpdateEnv+"=1")
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	return cmd
}

// runUpdateWith es el update desatendido (sin asistente).
func runUpdateWith(opts *installer.Options, d updateDeps) error {
	return runUpdateWithFlags(opts, installer.InstallFlags{Yes: true}, d)
}

// needsRelease indica si hay que instalar la release: es más nueva, o el
// binario en curso es un build local y la release no es más vieja que su
// versión base (HCD-109: lo instalado viene siempre del canal oficial).
func needsRelease(res installer.UpdateCheckResult) bool {
	if res.NoPackage {
		return false
	}
	if res.Newer {
		return true
	}
	if !installer.IsLocalBuild() {
		return false
	}
	base, ok := installer.BaseSemver(version)
	if !ok {
		return res.Latest != ""
	}
	_, latestOK := installer.BaseSemver(res.Latest)
	return latestOK && !installer.IsNewer(base, res.Latest)
}

// printNoPlatformPackage explica por qué no se instala una release sin paquete
// para esta plataforma; no es un error y la instalación actual sigue igual.
func printNoPlatformPackage(out io.Writer, latest string) {
	fmt.Fprintf(out, "ℹ La release %s no publica paquete para %s/%s: se mantiene pi-gomemory %s. Plataformas soportadas: Linux y Windows con WSL 2.\n",
		latest, runtime.GOOS, runtime.GOARCH, version)
}

// verifyUpdate comprueba que el binario y el manifiesto quedaron en latest y
// muestra el resumen del update (HCD-109).
func verifyUpdate(opts *installer.Options, d updateDeps, exe, latest string) error {
	got, err := d.installedVersion(exe)
	if err != nil || got != latest {
		return fmt.Errorf("el binario %s quedó en %q y debía ser %s (%v); vuelve a ejecutar pi-gomemory-setup update", exe, got, latest, err)
	}
	m, err := installer.ReadManifest(opts.HomeDir)
	if err != nil || m == nil || m.Version != latest {
		mv := ""
		if m != nil {
			mv = m.Version
		}
		return fmt.Errorf("el manifiesto quedó en %q y debía ser %s (%v); vuelve a ejecutar pi-gomemory-setup update", mv, latest, err)
	}
	fmt.Fprintln(d.out, "\nResumen del update:")
	fmt.Fprintf(d.out, "  ✓ binario     %s (release oficial) · %s\n", got, exe)
	fmt.Fprintf(d.out, "  ✓ manifiesto  %s · %s\n", m.Version, installer.ManifestPath(opts.HomeDir))
	pending := d.outdated(latest)
	if len(pending) == 0 {
		fmt.Fprintln(d.out, "  ✓ componentes al día (pi, mem, codegraph, herdr y paquetes fijados)")
	}
	for _, p := range pending {
		how := strings.Join(p.Update, " ")
		if how == "" {
			how = p.Manual
		}
		fmt.Fprintf(d.out, "  ⚠ %s %s → %s pendiente (%s)\n", p.Name, p.Current, p.Latest, how)
	}
	return nil
}

// childInstallEnv devuelve el entorno del install relanzado por update. Una
// PI_GOMEMORY_BIN_DIR no vacía gana y el manifiesto no se lee; si no, se pasa
// el bin_dir registrado. Sin manifiesto (o ENOTDIR) o con bin_dir vacío se
// usa el directorio por defecto; cualquier otro error de lectura impide
// actualizar antes de descargar nada (HCD-035, H-04, Q1, Q14).
func childInstallEnv(home string) ([]string, error) {
	env := os.Environ()
	if os.Getenv("PI_GOMEMORY_BIN_DIR") != "" {
		return env, nil
	}
	m, err := installer.ReadManifest(home)
	if errors.Is(err, syscall.ENOTDIR) {
		return env, nil
	}
	if err != nil {
		return nil, fmt.Errorf("leer el manifiesto de la instalación antes de actualizar: %w", err)
	}
	if m == nil || m.BinDir == "" {
		return env, nil
	}
	return append(env, "PI_GOMEMORY_BIN_DIR="+m.BinDir), nil
}

func hasInteractiveTTY() bool {
	if term.IsTerminal(int(os.Stdout.Fd())) {
		if f, err := os.Open("/dev/tty"); err == nil {
			_ = f.Close()
			return true
		}
	}
	return false
}

func installFlagsToArgs(f installer.InstallFlags) []string {
	var args []string
	if f.Yes {
		args = append(args, "--yes")
	}
	if f.NoWizard {
		args = append(args, "--no-wizard")
	}
	if f.AllowDowngrade {
		args = append(args, "--allow-downgrade")
	}
	if f.Theme != "" {
		args = append(args, "--theme="+f.Theme)
	}
	if f.GlyphStyle != "" {
		args = append(args, "--glyphs="+f.GlyphStyle)
	}
	if f.InstallFonts != nil {
		if *f.InstallFonts {
			args = append(args, "--fonts")
		} else {
			args = append(args, "--no-fonts")
		}
	}
	return args
}

// runUpdateWithFlags extiende update con el asistente visual precargado en
// terminales interactivas (y modo desatendido con --yes o sin TTY).
func runUpdateWithFlags(opts *installer.Options, flags installer.InstallFlags, d updateDeps) error {
	interactive := !flags.Yes && !flags.NoWizard && os.Getenv("PI_GOMEMORY_SYNC_YES") != "1" && hasInteractiveTTY()
	res := installer.CheckUpdate(version, installer.UpdateCheckConfig{APIURL: d.apiURL, BaseURL: d.baseURL, Timeout: 10 * time.Second, Force: true})
	if res.Err != nil {
		return fmt.Errorf("consultar la última release: %w (para reconciliar solo las herramientas: pi-gomemory-setup sync)", res.Err)
	}
	if res.NoPackage {
		printNoPlatformPackage(d.out, res.Latest)
	}
	download := needsRelease(res)
	if !download {
		if interactive {
			fmt.Fprintf(d.out, "✓ pi-gomemory-setup ya está al día (%s). Abriendo asistente para revisar preferencias y reconciliar...\n", version)
			flags.FromUpdate = true
			return installer.InstallAllWithFlags(EmbeddedAssets, opts, flags)
		}
		resume := false
		if !installer.IsLocalBuild() && res.Latest != "" && version == res.Latest {
			m, err := installer.ReadManifest(opts.HomeDir)
			if err != nil {
				return fmt.Errorf("comprobar el manifiesto antes de reintentar la instalación: %w", err)
			}
			resume = m == nil || m.Version != version
		}
		if !resume {
			fmt.Fprintf(d.out, "✓ pi-gomemory-setup ya está al día (%s). Reconciliando herramientas...\n", version)
			if err := d.sync(); err != nil {
				return err
			}
			fmt.Fprintln(d.out, "==> Revisando las skills externas (skills.sh)...")
			return d.skills()
		}
	}
	env, err := childInstallEnv(opts.HomeDir)
	if err != nil {
		return err
	}
	if !interactive {
		env = append(env, "PI_GOMEMORY_SYNC_YES=1")
	}
	exe, err := d.executable()
	if err != nil {
		return err
	}
	if resolved, err := filepath.EvalSymlinks(exe); err == nil {
		exe = resolved
	}
	if download {
		from := version
		if installer.IsLocalBuild() {
			from += " (build local)"
		}
		fmt.Fprintf(d.out, "==> Actualizando %s → %s (release oficial)...\n", from, res.Latest)
		if err := d.download(installer.UpdateConfig{BaseURL: d.baseURL, Tag: res.Latest, Target: exe}); err != nil {
			if errors.Is(err, installer.ErrNoPlatformPackage) {
				printNoPlatformPackage(d.out, res.Latest)
				return nil
			}
			return err
		}
		_ = os.Remove(installer.DefaultUpdateCachePath(opts.PiAgentDir))
	} else {
		fmt.Fprintf(d.out, "==> Completando la instalación de %s sin volver a descargar...\n", res.Latest)
	}

	if err := d.run(exe, installFlagsToArgs(flags), env); err != nil {
		return fmt.Errorf("reinstalar con %s: %w", res.Latest, err)
	}
	if err := verifyUpdate(opts, d, exe, res.Latest); err != nil {
		return err
	}
	fmt.Fprintf(d.out, "✓ pi-gomemory actualizado a %s.\n", res.Latest)
	return nil
}

func runThemeCmd(opts *installer.Options, args []string, out io.Writer) error {
	if len(args) == 1 && (args[0] == "--list" || args[0] == "list") {
		fmt.Fprintln(out, "Paletas de tema disponibles para Pi:")
		for _, pr := range installer.PalettePresets() {
			fmt.Fprintf(out, "  %-12s %s\n", pr.Name, pr.Description)
		}
		return nil
	}
	name := ""
	for _, arg := range args {
		if arg == "--sync-herdr" {
			continue // Alias de la variante de prueba; ahora se sincroniza por defecto.
		}
		if name != "" || !installer.ValidPalette(arg) {
			return fmt.Errorf("argumento de tema no válido %q (usa `pi-gomemory-setup theme [nombre]` o `theme --list`)", arg)
		}
		name = strings.ToLower(strings.TrimSpace(arg))
	}
	// Leer las preferencias antes de tocar nada: si ui.json es ilegible, se
	// aborta sin instalar el tema ni sobrescribir el archivo (H-01, HCD-120).
	prefs, err := installer.ReadUIPrefs(opts.HomeDir)
	if err != nil {
		return fmt.Errorf("leer preferencias visuales: %w", err)
	}
	if name == "" {
		if tty := installer.OpenInteractiveTTY(); tty != nil {
			chosen, err := installer.RunThemePicker(opts, tty, out)
			_ = tty.Close()
			if err != nil {
				if errors.Is(err, installer.ErrWizardCancelled) {
					fmt.Fprintf(out, "\n%s○ Selección de tema cancelada. No se ha modificado ningún archivo.%s\n", installer.ColorWarning, installer.ColorReset)
					return nil
				}
				return err
			}
			name = chosen
		} else if prefs.Theme != "" {
			name = prefs.Theme
		} else {
			name = installer.DefaultThemeName
		}
	}
	if err := installer.InstallThemeByName(EmbeddedAssets, opts.PiAgentDir, name); err != nil {
		return err
	}
	prefs.Theme = name
	if err := installer.WriteUIPrefs(opts.HomeDir, prefs); err != nil {
		return fmt.Errorf("tema %s instalado en Pi, pero no se guardaron las preferencias visuales: %w", name, err)
	}
	fmt.Fprintf(out, "✓ Tema %s instalado y activado en Pi.\n", name)
	if err := syncThemeToHerdr(opts.HomeDir, name, out); err != nil {
		fmt.Fprintf(out, "⚠ %v\n", err)
	}
	return nil
}

func syncThemeToHerdr(homeDir, name string, out io.Writer) error {
	result, err := installer.SyncHerdrThemeSelection(homeDir, name, true)
	if err != nil {
		return fmt.Errorf("no se pudo guardar el tema de Herdr: %w", err)
	}
	if result.Skipped != "" {
		fmt.Fprintf(out, "○ Herdr (%s): %s.\n", result.Path, result.Skipped)
		return nil
	}
	// Aunque el archivo no cambie, el cliente puede seguir usando una
	// configuración anterior (por ejemplo, tras una recarga fallida).
	reloaded, err := installer.ReloadHerdrTheme(context.Background())
	switch {
	case err != nil:
		return fmt.Errorf("tema %s guardado para Herdr (%s), pero no se pudo confirmar la recarga: %w", name, result.Path, err)
	case reloaded:
		fmt.Fprintf(out, "✓ Herdr recargó la configuración del tema %s.\n", name)
	case result.Changed:
		fmt.Fprintf(out, "✓ Tema %s guardado para Herdr (%s).\n", name, result.Path)
	default:
		fmt.Fprintf(out, "○ Herdr: sin cambios para %s (%s).\n", name, result.Path)
	}
	return nil
}

func runFontsCmd(opts *installer.Options, args []string, out io.Writer) error {
	sub := "install"
	if len(args) > 0 {
		sub = args[0]
	}
	switch sub {
	case "status":
		found := installer.DetectInstalledNerdFonts()
		if len(found) == 0 {
			fmt.Fprintln(out, "○ Sin Nerd Fonts detectadas. Ejecuta `pi-gomemory-setup fonts` para instalar las 4 embebidas.")
			return nil
		}
		fmt.Fprintf(out, "✓ %d Nerd Font(s) detectadas en el sistema.\n", len(found))
		return nil
	case "install":
		res, err := installer.InstallBundledFontsForHome(context.Background(), opts.HomeDir)
		if err != nil {
			return err
		}
		fmt.Fprintf(out, "✓ Nerd Fonts en %s (%d instaladas, %d ya presentes: JetBrainsMono, FiraCode, MesloLGS, Symbols).\n",
			res.Dir, len(res.Installed), len(res.AlreadyPresent))
		if res.CacheRefreshed {
			fmt.Fprintln(out, "  · Caché de fuentes (fc-cache) actualizada.")
		}
		return nil
	default:
		return fmt.Errorf("subcomando desconocido para fonts: %q (usa: install | status)", sub)
	}
}

func runDoctorCmd(opts *installer.Options, args []string, out, errOut io.Writer) int {
	asJSON := false
	doFix := false
	var only []string
	for _, a := range args {
		switch {
		case a == "--json":
			asJSON = true
		case a == "--fix":
			doFix = true
		case strings.HasPrefix(a, "--only="):
			raw := strings.TrimPrefix(a, "--only=")
			added := 0
			for _, part := range strings.Split(raw, ",") {
				cat := strings.ToLower(strings.TrimSpace(part))
				if cat == "" {
					continue
				}
				if !installer.ValidDoctorFixCategory(cat) {
					fmt.Fprintf(errOut, "categoría no válida en --only: %q (válidas: memories, codegraph, skills, harness)\n", cat)
					return 2
				}
				only = append(only, cat)
				added++
			}
			if added == 0 {
				fmt.Fprintln(errOut, "--only requiere al menos una categoría válida (memories, codegraph, skills, harness)")
				return 2
			}
		default:
			fmt.Fprintf(errOut, "opción desconocida para doctor: %s (admite --json, --fix, --only=memories,codegraph,skills,harness)\n", a)
			return 2
		}
	}
	if doFix {
		rep := installer.RunDoctorFix(opts, only, EmbeddedAssets)
		if asJSON {
			enc := json.NewEncoder(out)
			enc.SetIndent("", "  ")
			if err := enc.Encode(rep); err != nil {
				fmt.Fprintf(errOut, "error generando JSON de doctor --fix: %v\n", err)
				return 1
			}
		} else {
			installer.PrintDoctorFix(rep, out)
		}
		for _, a := range rep.Actions {
			if a.Status == "failed" {
				return 1
			}
		}
		if rep.After.Summary.Fail > 0 {
			return 1
		}
		return 0
	}
	items := installer.RunDoctor(opts, EmbeddedAssets)
	if asJSON {
		enc := json.NewEncoder(out)
		enc.SetIndent("", "  ")
		if err := enc.Encode(installer.BuildDoctorReport(items)); err != nil {
			fmt.Fprintf(errOut, "error generando JSON de doctor: %v\n", err)
			return 1
		}
		return 0
	}
	installer.PrintDoctor(items)
	return 0
}
