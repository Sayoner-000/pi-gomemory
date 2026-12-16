package installer

import (
	"math"
	"testing"
)

// TestHCD134ActiveCapsuleAndPulseContrast: la cápsula activa de la ruta HCD usa de
// fondo el accent con un 15 % de text (paintActiveCapsule) y de texto el fondo de la
// terminal (`scrollbarTrack` = abismo en los temas generados); la cabeza del riel late
// entre su color caliente y una opacidad mínima de 0,7 sobre ese fondo
// (laserHeadRgb/laserPulseLevel). En las 9 paletas: texto activo ≥ 7:1, fondo activo
// ≥ 5:1 frente a las cápsulas vecinas (`selectedBg` = PanelHi) y tono más tenue de la
// cabeza ≥ 3:1 sobre el fondo de la terminal.
func TestHCD134ActiveCapsuleAndPulseContrast(t *testing.T) {
	const lift, pulseFloor = 0.15, 0.7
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
		head := mixHex(p.Text, p.Accent, 0.85)
		dimmest := mixHex(head, p.Abismo, pulseFloor)
		if r := ContrastRatio(dimmest, p.Abismo); r < 3.0 || math.IsNaN(r) {
			t.Errorf("%s: cabeza en su tono más tenue %s sobre abismo %s = %.2f:1 (< 3:1)", preset.Name, dimmest, p.Abismo, r)
		}
	}
}
