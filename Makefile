.PHONY: all build install require-dev doctor dist clean skills-embed

BINARY_NAME=pi-gomemory
BIN_DIR=bin
DIST_DIR=dist
VERSION ?= $(shell git describe --tags --always 2>/dev/null || echo "v1.0.0")

all: build

build:
	@mkdir -p $(BIN_DIR)
	go build -ldflags="-s -w -X main.version=$(VERSION) -X main.buildSource=local" -o $(BIN_DIR)/$(BINARY_NAME)-setup .

# HCD-109: la instalación normal llega por el canal oficial (pi-gomemory-setup
# update o install.sh). make install es solo para desarrollo: exige DEV=1, deja
# el binario marcado como build local (el launcher lo reemplaza por la release
# en el siguiente arranque) y nunca instala una versión más vieja que la
# instalada, salvo ALLOW_DOWNGRADE=1.
require-dev:
	@if [ "$(DEV)" != "1" ]; then \
		echo "✗ make install instala un build local de desarrollo. Para estar al día usa el canal oficial: pi-gomemory-setup update"; \
		echo "  Si de verdad quieres el build local, ejecuta: make install DEV=1"; \
		exit 1; \
	fi
	@git fetch --tags -q 2>/dev/null || true
	@latest="$$(git tag --sort=-v:refname 2>/dev/null | head -1)"; here="$$(git describe --tags --abbrev=0 2>/dev/null)"; \
	if [ -n "$$latest" ] && [ "$$latest" != "$$here" ]; then \
		echo "⚠ Este clon está en $$here y la última etiqueta es $$latest: haz git pull antes de instalar."; \
	fi

install: require-dev build
	./$(BIN_DIR)/$(BINARY_NAME)-setup check-downgrade $(if $(filter 1,$(ALLOW_DOWNGRADE)),--allow-downgrade,)
	@mkdir -p $(HOME)/.local/bin
	cp $(BIN_DIR)/$(BINARY_NAME)-setup $(HOME)/.local/bin/.pi-gomemory-setup.tmp
	mv -f $(HOME)/.local/bin/.pi-gomemory-setup.tmp $(HOME)/.local/bin/pi-gomemory-setup
	./$(BIN_DIR)/$(BINARY_NAME)-setup install $(if $(filter 1,$(ALLOW_DOWNGRADE)),--allow-downgrade,)

doctor: build
	./$(BIN_DIR)/$(BINARY_NAME)-setup doctor

dist:
	@bash scripts/build-release.sh $(VERSION)

# HCD-095: un único tag publicado, nunca copias de agentes ni un working tree.
# --record registra sin copiar; si alguna skill no coincide, la base es desconocida.
GOMEMORY_SOURCE ?= ../gomemory
GOMEMORY_TAG ?=
skills-embed:
	node scripts/skills-embed.mjs "$(GOMEMORY_SOURCE)" "$(GOMEMORY_TAG)" skills

skills-provenance:
	node scripts/skills-embed.mjs "$(GOMEMORY_SOURCE)" "$(GOMEMORY_TAG)" skills --record

clean:
	rm -rf $(BIN_DIR)/$(BINARY_NAME)-setup $(DIST_DIR)
