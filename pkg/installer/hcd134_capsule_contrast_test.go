package installer

import (
	"fmt"
	"math"
	"testing"
)

func mixHex(a, b string, wa float64) string {
	ar, ag, ab := HexToRGB(a)
	br, bg, bb := HexToRGB(b)
	m := func(x, y uint8) int { return int(math.Round(float64(x)*wa + float64(y)*(1-wa))) }
	return fmt.Sprintf("#%02x%02x%02x", m(ar, br), m(ag, bg), m(ab, bb))
}

// La etapa activa contrasta con el texto y las cápsulas vecinas en los nueve temas.
func TestHCD134ActiveCapsuleContrast(t *testing.T) {
	const lift = 0.15
	presets := PalettePresets()
	if len(presets) != 9 {
		t.Fatalf("se esperaban 9 paletas integradas, hay %d", len(presets))
	}
	for _, preset := range presets {
		p := preset.Palette
		active := mixHex(p.Text, p.Accent, lift)
		if r := ContrastRatio(p.Abismo, active); r < 7.0 {
			t.Errorf("%s: texto %s sobre cápsula activa %s = %.2f:1 (< 7:1)", preset.Name, p.Abismo, active, r)
		}
		if r := ContrastRatio(active, p.PanelHi); r < 5.0 {
			t.Errorf("%s: cápsula activa %s frente a selectedBg %s = %.2f:1 (< 5:1)", preset.Name, active, p.PanelHi, r)
		}
	}
}
