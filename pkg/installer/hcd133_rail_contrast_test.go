package installer

import (
	"fmt"
	"math"
	"testing"
)

// mixHex mezcla a y b con peso wa para a, como mixRgb de extensions/gomemory-banner.ts.
func mixHex(a, b string, wa float64) string {
	ar, ag, ab := HexToRGB(a)
	br, bg, bb := HexToRGB(b)
	m := func(x, y uint8) int { return int(math.Round(float64(x)*wa + float64(y)*(1-wa))) }
	return fmt.Sprintf("#%02x%02x%02x", m(ar, br), m(ag, bg), m(ab, bb))
}

// TestHCD133LaserRailContrast: el riel del pie pinta el haz con `accent`, la cabeza
// con text mezclado con accent (0.85, como renderLaserRow) y las marcas de etapas
// pendientes con `dim`, sobre el fondo de la terminal (`abismo`). Las tres piezas
// que transmiten progreso deben llegar a 3:1 (elemento gráfico, WCAG 1.4.11) en
// las 9 paletas integradas; la estela de puntos es decorativa.
func TestHCD133LaserRailContrast(t *testing.T) {
	presets := PalettePresets()
	if len(presets) != 9 {
		t.Fatalf("se esperaban 9 paletas integradas, hay %d", len(presets))
	}
	for _, preset := range presets {
		p := preset.Palette
		pieces := []struct{ name, hex string }{
			{"haz (accent)", p.Accent},
			{"cabeza (text+accent)", mixHex(p.Text, p.Accent, 0.85)},
			{"marca pendiente (dim)", p.Dim},
		}
		for _, piece := range pieces {
			if ratio := ContrastRatio(piece.hex, p.Abismo); ratio < 3.0 {
				t.Errorf("%s: %s %s sobre abismo %s = %.2f:1 (< 3:1)", preset.Name, piece.name, piece.hex, p.Abismo, ratio)
			}
		}
	}
}
