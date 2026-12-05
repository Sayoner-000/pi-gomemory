package installer

import (
	"encoding/json"
	"io/fs"
)

// EmbeddedSkillsVersion returns a version only for a complete, hash-matching
// snapshot recorded from one published gomemory tag. Unknown is not version 0.
func EmbeddedSkillsVersion(assets fs.FS) string {
	b, err := fs.ReadFile(assets, "skills/provenance.json")
	if err != nil {
		return ""
	}
	var meta struct {
		Schema  int    `json:"schema"`
		Tag     string `json:"tag"`
		Version string `json:"mem_version"`
		Skills  map[string]struct {
			Hash   string `json:"sha256"`
			Source string `json:"source"`
		} `json:"skills"`
	}
	if json.Unmarshal(b, &meta) != nil || meta.Schema != 1 || meta.Tag != "v"+meta.Version {
		return ""
	}
	if _, ok := skillVersionCompare(meta.Version, meta.Version); !ok {
		return ""
	}
	entries, err := fs.ReadDir(assets, "skills")
	if err != nil {
		return ""
	}
	count := 0
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		count++
		entry, ok := meta.Skills[e.Name()]
		if !ok || entry.Source == "" {
			return ""
		}
		raw, err := fs.ReadFile(assets, "skills/"+e.Name()+"/SKILL.md")
		if err != nil || entry.Hash != contentHash(raw) {
			return ""
		}
	}
	if count == 0 || count != len(meta.Skills) {
		return ""
	}
	return meta.Version
}
