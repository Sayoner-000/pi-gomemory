package installer

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"
)

func TestProfileRoundTrip(t *testing.T) {
	src := sandbox(t)
	dst := sandbox(t)
	writeFile(t, filepath.Join(src.PiAgentDir, "settings.json"), `{"theme":"gomemory","hideThinkingBlock":true,"secret":"not portable"}`)
	for _, opts := range []*Options{src, dst} {
		writeFile(t, filepath.Join(opts.HomeDir, ".claude", "skills", "mine", "SKILL.md"), "local original")
	}
	if _, err := SyncSkillRepo(repoAssets(t), src.HomeDir); err != nil {
		t.Fatal(err)
	}
	var profile, out, errOut bytes.Buffer
	if code := RunProfile(src, []string{"export"}, nil, &profile, &errOut); code != 0 {
		t.Fatal(errOut.String())
	}
	settings := filepath.Join(dst.PiAgentDir, "settings.json")
	writeFile(t, settings, `{"model":"keep"}`)
	file := filepath.Join(dst.HomeDir, ".claude", "skills", "mine", "SKILL.md")
	before, err := os.Stat(file)
	if err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 2; i++ {
		if code := RunProfile(dst, []string{"import"}, bytes.NewReader(profile.Bytes()), &out, &errOut); code != 0 {
			t.Fatalf("import: %s", errOut.String())
		}
	}
	after, _ := os.Stat(file)
	if readFile(t, file) != "local original" || !before.ModTime().Equal(after.ModTime()) {
		t.Fatal("modificó archivo enlazado")
	}
	link := filepath.Join(SkillRepoDir(dst.HomeDir), "mine")
	target, err := filepath.EvalSymlinks(link)
	wantTarget, resolveErr := filepath.EvalSymlinks(filepath.Dir(file))
	if err != nil || resolveErr != nil || target != wantTarget {
		t.Fatalf("%s %v", target, err)
	}
	obj, err := readJSONObject(settings)
	if err != nil || string(obj["model"]) != `"keep"` || string(obj["theme"]) != `"gomemory"` || string(obj["hideThinkingBlock"]) != "true" {
		t.Fatalf("%s %v", obj, err)
	}
	if _, ok := obj["secret"]; ok {
		t.Fatal("copió secreto")
	}
}
