# theme respeta los errores de ReadUIPrefs y WriteUIPrefs (H-01)

ID: HCD-120
Tipo: fix
Carril: fast
Motivo: fix con reproducción clara (ACR C-003), sin decisiones abiertas

## Intención
Que pi-gomemory-setup theme falle sin modificar nada si ui.json es ilegible y propague el error si no puede guardar las preferencias, en vez de anunciar éxito

## Reproducción
Origen: hallazgo H-01 (ACR C-003, A-003 + B-002) de `docs/audits/2026-12-12-acr-adm.md` sobre la revisión 4e15f07f.

En `main.go`, la función `runThemeCmd` hace `prefs, _ := installer.ReadUIPrefs(...)` y `_ = installer.WriteUIPrefs(...)`. Después imprime `✓ Tema <nombre> instalado y activado en Pi.` y devuelve nil.

1. Escribe `{no es json` en `~/.pi-gomemory/ui.json`.
2. Ejecuta `pi-gomemory-setup theme nord`.
3. Sale con código 0 y muestra el `✓`. `~/.pi-gomemory/ui.json` queda sobrescrito con los valores por defecto, aunque `ReadUIPrefs` documenta que devuelve error precisamente para no sobrescribir una configuración ilegible. Además, el tema ya quedó instalado y activado en Pi.
4. Si `~/.pi-gomemory/ui.json` no se puede escribir, por ejemplo porque `~/.pi-gomemory/` es de solo lectura, el comando también muestra el `✓` y sale con código 0.

Test de regresión: `go test -run TestThemeCmdRespectsUIPrefsErrors .`

## Alcance
Incluido: `runThemeCmd` en `main.go` lee las preferencias una sola vez antes de instalar nada. Si la lectura falla, devuelve el error sin tocar `~/.pi-gomemory/ui.json` ni el tema de Pi. Si la escritura falla, devuelve el error y no muestra el `✓`. La rama sin TTY ya no recurre en silencio al tema por defecto cuando `~/.pi-gomemory/ui.json` es ilegible. Se añaden tests de regresión en `main_wizard_test.go`.
Excluido: H-02 a H-07, el helper común de preferencias para todos los comandos (propuesta 1 del informe), `RunThemePicker` (su lectura solo preselecciona la vista previa y el comando falla antes si `~/.pi-gomemory/ui.json` es ilegible) y el `saveToolView` de TypeScript.

## ¿Qué pasa si no lo hacemos?
Una configuración visual corrupta, o escrita a mano con un error, se pierde en silencio y se sustituye por los valores por defecto (estilo de glifos, cabecera e instalación de fuentes). Si `~/.pi-gomemory/ui.json` no se puede escribir, la persona recibe un éxito falso y el tema elegido no se persiste para `install` ni para `update`.

## Alternativa más barata
Avisar con `⚠` sin cambiar el código de salida. Se descarta porque la escritura igual sobrescribiría el archivo ilegible, que es justo lo que `ReadUIPrefs` intenta evitar. Propagar el error cuesta lo mismo y sigue lo que ya hace `pkg/installer/installer.go`, que trata `WriteUIPrefs` como fatal.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla en `main.go` (`runThemeCmd`), con el test de `main_wizard_test.go` → re-ejecutar la reproducción

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 12:09 -05:00 · tarea 1 · rojo observado · caducada · `go test -count=1 -run TestThemeCmdRespectsUIPrefsErrors .` (salida 1)
      --- FAIL: TestThemeCmdRespectsUIPrefsErrors (0.03s)
          --- FAIL: TestThemeCmdRespectsUIPrefsErrors/ui.json_ilegible_no_se_sobrescribe_ni_se_instala_el_tema (0.02s)
              main_wizard_test.go:78: esperaba error con ui.json ilegible; salida: ✓ Tema nord instalado y activado en Pi.
                  ○ Herdr (/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestThemeCmdRespectsUIPrefsErrorsui.json_ilegible_no_se_sobresc1020121011/001/.config/herdr/config.toml): no existe la configuración de Herdr.
          --- FAIL: TestThemeCmdRespectsUIPrefsErrors/fallo_al_guardar_ui.json_se_propaga (0.01s)
              main_wizard_test.go:110: esperaba error al no poder guardar ui.json; salida: ✓ Tema nord instalado y activado en Pi.
                  ○ Herdr (/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestThemeCmdRespectsUIPrefsErrorsfallo_al_guardar_ui.json_se_pr3041638653/001/.config/herdr/config.toml): no existe la configuración de Herdr.
      FAIL
      FAIL	pi-gomemory	0.658s
      FAIL
- 2026-12-12 12:09 -05:00 · tarea 1 · verde · caducada · `go test -count=1 -run TestThemeCmdRespectsUIPrefsErrors .` (salida 0)
      ok  	pi-gomemory	0.218s
- 2026-12-12 12:11 -05:00 · tarea 1 · verde · vigente · `go test -count=1 -run TestThemeCmdRespectsUIPrefsErrors .` (salida 0)
      ok  	pi-gomemory	0.204s

## Siguiente
Cerrada con aprobación sobre la revisión 30013ee4ff63.
