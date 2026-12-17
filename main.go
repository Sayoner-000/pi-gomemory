package main

import "pi-gomemory/internal/cli"

// Se inyectan al compilar: -X main.version=vX.Y.Z y, en builds locales,
// -X main.buildSource=local (HCD-109).
var (
	version     = "dev"
	buildSource = ""
)

func main() {
	cli.Run(EmbeddedAssets, version, buildSource)
}
