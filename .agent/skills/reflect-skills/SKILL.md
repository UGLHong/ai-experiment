can you c---
name: reflect-skills
description: Reflect on session learnings and observations and update existing skills or create new skills
metadata:
  agent: engineer
  model: anthropic/claude-sonnet-4-5
allowed-tools: Bash(read), Bash(list_directory), Bash(grep), Bash(edit)
compatibility: Requires file system read access and internet access for spec reference
---

# Reflect on Session Learnings

This skill helps you reflect on session corrections, key learnings, observations, new standards, and best practices established during development work.

## Usage

To reflect on your session, simply type:

```
/reflect-skills
```

## What This Skill Does

1. **Reviews session corrections**: Analyzes what was corrected during the session
2. **Identifies key learnings**: Extracts important observations and patterns
3. **Compares against existing skills**: Reviews skills in `@.claude/skills/` and `@AGENTS.md`
4. **Plans improvements**: Proposes changes/additions to skills and agents.md
5. **Suggests automation**: Identifies scripts for automation or devtooling to make skills more powerful

## Process

### Before Reviewing or Updating Skills

Make sure to read up on the Agent Skills specification at https://agentskills.io/specification to ensure you understand the format and best practices.

### Review Steps

1. **Gather session context**: Review what was learned during the current development session
2. **Compare with existing documentation**:
   - Check `@.claude/skills/` for existing skills
   - Check `@AGENTS.md` for current agent instructions
3. **Identify gaps**: Note where new standards or best practices emerged
4. **Propose updates**: Create a plan for updating or adding skills
5. **Suggest automation**: Identify opportunities for scripts or devtooling

## Output Format

When proposing changes, structure your response as follows:

### Summary of Learnings

Brief overview of key insights from the session.

### Proposed Skill Updates

| Skill Name | Type | Description |
|------------|------|-------------|
| `skill-name` | Update/Add | What it does and why it's needed |

### Specific Changes

For each proposed change:

1. **Current State**: What exists now
2. **Proposed Change**: What should be updated
3. **Rationale**: Why this change improves the workflow

### Automation Opportunities

Identify scripts or tools that could be created:

- Script name and purpose
- How it enhances the skill
- Implementation approach

## Best Practices

- **Be specific**: Clearly articulate what was learned and why it matters
- **Reference existing patterns**: Build on established conventions
- **Consider future projects**: Think about how learnings apply beyond this project
- **Balance detail and brevity**: Provide enough context without overwhelming
- **Validate against spec**: Ensure new skills follow the Agent Skills specification

## Examples

### Example: Adding a New Skill

**Learning**: During the session, we discovered that all API endpoints need consistent error handling patterns.

**Proposed Update**: Create a new skill called `api-error-handling` that:
- Documents the standard error response format
- Provides a utility function for consistent error throwing
- Includes examples of common error scenarios

### Example: Updating Existing Skill

**Learning**: We found that the `commit` skill should always check for trailing newlines before committing.

**Proposed Update**: Add a new section to the `commit` skill documenting the trailing newline requirement and integrating it into the pre-commit verification steps.

### Example: Automation Opportunity

**Learning**: We repeatedly had to check if documentation was updated before marking tasks complete.

**Automation**: Create a script `scripts/check-docs-updated.sh` that:
- Scans recent changes for code modifications
- Checks if corresponding docs exist in `/docs`
- Reports missing documentation updates

## When to Use This Skill

- At the end of a development session
- After completing a significant feature
- When discovering new patterns or best practices
- When noticing recurring issues that could be prevented
- Before starting a new project to capture lessons learned

## Integration with Project Rules

This skill works in conjunction with the project's `.agent/rules/` directory:

- New rules can be created as part of the reflection process
- Rules should be added to `.agent/rules/` for persistence
- The `AGENTS.md` file should be updated to reference new rules
- Consider creating a dedicated rule file for each major pattern discovered

## Remember

The goal of this skill is to continuously improve the development workflow by:
1. Capturing learnings from each session
2. Translating them into actionable skills and rules
3. Creating automation to enforce best practices
4. Ensuring knowledge is preserved for future work

By regularly using this skill, you build a growing library of institutional knowledge that makes future development more efficient and consistent.