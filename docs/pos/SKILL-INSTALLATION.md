# `tatalora-pos` Skill Installation & Verification

- **Skill Directory**: `.agents/skills/tatalora-pos/`
- **Master Skill**: `.agents/skills/tatalora-pos/SKILL.md` (with `name: tatalora-pos` and `description` YAML frontmatter)
- **Supporting Files**: 18 files in `references/`, 3 files in `checklists/`, 4 files in `examples/` (26 files total).
- **Persistent Routing Rule**: `.agents/rules/tatalora-pos.md` (`trigger: model_decision`).
- **Verification**: Verified all 26 files exist on disk in `.agents/skills/tatalora-pos/` and match the Antigravity workspace discovery convention (`.agents/skills/<name>/SKILL.md` + `.agents/rules/*.md`). A workspace reload may be required for the IDE to index the new skill in future sessions.
