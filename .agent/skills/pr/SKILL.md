---
name: pr
description: Create high-quality, descriptive pull requests with intelligent analysis of changes, automatic title generation, and comprehensive descriptions
allowed-tools: Bash(find:*), Bash(ls:*), Bash(gh:*), Bash(git:*)
compatibility: Requires git, GitHub CLI (gh), and internet access for PR creation
---

# /pr

Automates creation of high-quality, descriptive pull requests.

## Usage

```
/pr
/pr --draft
/pr --template <template_name>
/pr --reviewers <@user1,@user2>
/pr --base <branch_name>
```

Arguments: $ARGUMENTS

## Description

This command analyzes your current branch changes and creates a comprehensive pull request with proper formatting, context, and metadata. It enforces team conventions and improves communication efficiency.

### What it does:

#### 1. Change Analysis

Analyzes the current branch to understand the scope and nature of changes:

**Git Analysis:**

- Compares current branch against the base branch (default: develop) using `git diff <base>...HEAD`
- Creates PR towards the specified base branch (default: develop)
- Identifies modified, added, and deleted files
- Analyzes commit history since branch divergence
- Detects code patterns and architectural changes

**Code Impact Assessment:**

- Identifies breaking changes in public APIs
- Detects database migrations or schema changes
- Recognizes new dependencies or version updates
- Flags potential security implications

#### 2. Intelligent Title Generation

Creates conventional commit-style titles based on change analysis:

**Title Patterns:**

```
feat(api): add user profile management endpoints
fix(auth): resolve JWT token expiration handling
refactor(database): migrate from REST to GraphQL
docs(readme): update installation instructions
chore(deps): upgrade axios to v1.6.0
```

**Scope Detection:**

- Analyzes changed files to determine scope (api, frontend, auth, etc.)
- Uses directory structure and file patterns for context
- Considers framework conventions (controllers, services, components)

#### 3. Comprehensive Description Generation

Generates structured PR descriptions with multiple sections:

**Standard Template:**

```markdown
## Summary

- **What**: Brief description of the changes made
- **Why**: Business justification or problem being solved
- **How**: Technical approach and implementation details

## Changes Made

- [ ] Added user profile API endpoints (`/api/v1/profile/*`)
- [ ] Implemented profile validation middleware
- [ ] Updated database schema with profile fields
- [ ] Added comprehensive test coverage (95% line coverage)

## Testing

- [ ] Unit tests pass (`pnpm test`)
- [ ] Manual testing completed for profile CRUD operations
- [ ] Security testing for authentication edge cases

## Breaking Changes

**BREAKING**: Modified `/api/v1/user` response format

- Old: `{ "user": { "name": "...", "email": "..." } }`
- New: `{ "user": { "profile": { "name": "...", "email": "..." } } }`

## Migration Guide

For API consumers:

1. Update response parsing logic to access `user.profile.*`
2. Update any hardcoded field references
3. Test against staging environment before production deployment

## Screenshots/Demo

<!-- Add screenshots for UI changes -->
<!-- Add API response examples for backend changes -->

## Checklist

- [x] Code follows project style guidelines
- [x] Tests added/updated for new functionality
- [x] Documentation updated
- [x] No merge conflicts
- [ ] Security review completed (if applicable)
- [ ] Performance impact assessed
```

#### 4. Issue Linking

Automatically links related issues and tickets:

**Branch Name Analysis:**

- Detects patterns like `feature/WFL-123-user-profiles`
- Extracts issue numbers from branch names
- Generates appropriate closing keywords

**Generated Links:**

```markdown
Closes #WFL-123
Fixes WFL-456
Resolves https://github.com/org/repo/issues/789
```

#### 5. Smart Reviewer Suggestions

Suggests relevant reviewers based on code analysis:

**Review Assignment Logic:**

- Analyzes `git blame` on changed files to find frequent contributors
- Suggests domain experts based on file paths (frontend, backend, DevOps)
- Balances review load across team members

#### 6. Template System

Supports custom PR templates for different change types:

**Template Detection:**

- Analyzes changes to determine appropriate template
- Supports feature, bugfix, hotfix, and documentation templates
- Uses `.github/PULL_REQUEST_TEMPLATE.md` directory structure

**Custom Templates:**

```markdown
<!-- .github/pull_request_template/feature.md -->

## New Feature Checklist

- [ ] Feature flag implemented (if applicable)
- [ ] A/B testing configuration added
- [ ] Analytics events implemented
- [ ] Feature documentation written
- [ ] Rollback plan documented
```

### Advanced Features

#### CI/CD Integration

Generates PR descriptions that trigger appropriate CI workflows.

#### Performance Impact Analysis

Analyzes potential performance implications:

**Bundle Size Analysis:**

- Detects new dependencies that might increase bundle size
- Warns about large file additions
- Suggests code splitting opportunities

**Database Impact:**

- Identifies new queries or schema changes
- Warns about N+1 query patterns
- Suggests indexing for new query patterns

#### Security Considerations

Flags potential security implications:

**Security Checklist:**

- Authentication/authorization changes
- New external dependencies
- Input validation modifications
- Environment variable changes

## Examples

### Create a standard PR:

```
/pr
```

### Create a draft PR for early feedback:

```
/pr --draft
```

### Use a specific template:

```
/pr --template hotfix
```

### Specify reviewers:

```
/pr --reviewers @alice,@backend-team
```

### Specify a different base branch:

```
/pr --base main
/pr --base staging
```

## Configuration

Supports team-specific configuration via `.github/pr-config.yml`:

```yaml
auto_reviewers:
  min_reviewers: 1
  exclude_author: true
  balance_load: true

labels:
  auto_assign: true
  size_labels: true # small, medium, large based on diff size
  type_labels: true # feature, bugfix, docs, etc.
```

## Quality Assurance

### PR Title Validation

- Enforces conventional commit format
- Validates scope against known project modules
- Suggests improvements for unclear titles

### Description Quality Checks

- Ensures minimum description length
- Validates required sections are present
- Checks for TODO items or placeholder text

### Change Validation

- Warns about large PRs (suggests splitting)
- Flags missing tests for new features
- Detects missing documentation updates

## Integration with Other Commands

- Use after `/refactor` to document architectural changes
- Combine with `/test` results to include coverage information
- Use with `/document` to ensure documentation is updated
- Integrate with `/review` findings to address code quality issues