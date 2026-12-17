# Cómo publicar una release

Publicar una versión es subir un tag `vX.Y.Z` sobre el HEAD de `main`. El resto
lo hace GitHub Actions. Este documento es la fuente de verdad del proceso para
cualquier persona o agente que publique desde este repositorio.

## 1. Prepara la versión en un PR

En la misma rama del cambio (o en una rama `release/vX.Y.Z`):

- `CHANGELOG.md`: mueve `[Unreleased]` a `## [vX.Y.Z] - AAAA-MM-DD` (Keep a Changelog).
- `docs/releases/vX.Y.Z.md`: notas de la versión, y su enlace al principio de la lista de `docs/releases/README.md`.
- `README.md` (tabla de documentación) y `docs/index.md`: enlace a las notas nuevas.
- `docs/Guia-PI-GOMEMORY.html`: título, versiones de referencia y «Novedad en vX.Y.Z».

La versión del binario sale del tag (`-X main.version`); no hay archivo de versión que editar.

Antes del push, valida en local:

```bash
go vet ./... && go test -race ./... && node --test tests/*.test.mjs
for t in tests/check-release-ref.test.sh tests/publish-release-draft.test.sh tests/promote-release.test.sh tests/release-bundles.test.sh; do bash "$t"; done
```

`main` está protegida: el PR necesita en verde `go vet + go test -race (ubuntu-latest)` y `govulncheck + gitleaks`. Fusiona con merge commit, condicionado al SHA probado:

```bash
gh pr merge <PR> --merge --match-head-commit <SHA>
```

Espera a que la CI del push a `main` termine en verde.

## 2. Sube el tag

```bash
git switch main && git pull --ff-only
git tag -a vX.Y.Z -m "Release vX.Y.Z"
git push origin vX.Y.Z
```

Solo los administradores pueden crear tags `v*`, y nadie puede moverlos ni borrarlos (rulesets del repositorio). El tag debe apuntar al HEAD de `main`.

## 3. Qué hace GitHub Actions

1. `release-tag.yml` (push del tag) comprueba que el tag es estable y apunta al HEAD de `main`, y despacha `release.yml` en `main`.
2. `release.yml` (en `main`):
   - `authorize`: exige `main` protegida y que el tag remoto apunte al commit de la ejecución (`scripts/check-release-ref.sh`).
   - `package`: compila los cuatro paquetes (`linux_amd64`, `linux_arm64`, `darwin_amd64`, `darwin_arm64`), genera `SHA256SUMS`, firma la procedencia y verifica cada pareja tarball y bundle.
   - `draft`: sube los nueve archivos a un borrador y comprueba nombres y tamaños.
   - `publish`: revalida el tag, publica la release como latest y descarga sin credenciales los nueve archivos para compararlos con los compilados. Espera a que `/releases/latest` apunte al tag nuevo (`scripts/promote-release.sh`).

Si `publish` termina en verde, la release está publicada y verificada.

**Por qué `release.yml` no se dispara directamente con el tag.** `install.sh`, `update` y `/update` solo aceptan paquetes cuya atestación tenga la identidad `.github/workflows/release.yml@refs/heads/main` (HCD-129). Una ejecución lanzada por el tag firmaría desde `refs/tags/vX.Y.Z`, y todas las instalaciones rechazarían la actualización.

## 4. Comprueba la instalación

```bash
pi-gomemory-setup update --yes
pi-gomemory-setup version --verbose   # vX.Y.Z (release oficial)
```

## Si algo falla

- **El tag no apunta al HEAD de `main`** (entró otro merge entre medias): `release-tag.yml` falla sin publicar nada. Cuando `main` vuelva a coincidir con el tag, o si el tag es correcto y solo falló el despacho, lanza a mano:

  ```bash
  gh workflow run release.yml --ref main -f tag=vX.Y.Z
  ```

- **Falla `package` o `draft`:** no se ha publicado nada. Corrige la causa y vuelve a lanzar `release.yml`; `draft` reutiliza el borrador existente.
- **Falla `publish`:** si la release ya quedó publicada, reejecutar el job solo verifica. Si las URL públicas no coinciden, no muevas el tag ni subas archivos a mano: investiga primero.
- Un tag publicado no se reutiliza. Para corregir una release, publica una versión de parche nueva.
