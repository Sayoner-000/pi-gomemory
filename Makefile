.PHONY: all build install doctor dist clean skills-embed

BINARY_NAME=pi-gomemory
BIN_DIR=bin
DIST_DIR=dist
VERSION ?= $(shell git describe --tags --always 2>/dev/null || echo "v1.0.0")

all: build

build:
	@mkdir -p $(BIN_DIR)
	go build -ldflags="-s -w -X main.version=$(VERSION)" -o $(BIN_DIR)/$(BINARY_NAME)-setup .

install: build
	@mkdir -p $(HOME)/.local/bin
	cp $(BIN_DIR)/$(BINARY_NAME)-setup $(HOME)/.local/bin/.pi-gomemory-setup.tmp
	mv -f $(HOME)/.local/bin/.pi-gomemory-setup.tmp $(HOME)/.local/bin/pi-gomemory-setup
	./$(BIN_DIR)/$(BINARY_NAME)-setup install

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
