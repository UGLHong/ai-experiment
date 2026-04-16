---
description: Always check /docs for existing documentation before starting any task
globs:
alwaysApply: true
---

# Docs-First Rule

## Always Check /docs Before Working

Before starting any task — implementing a feature, fixing a bug, or refactoring — always look in the `/docs` folder for relevant documentation first.

## Why

The `/docs` folder contains feature specs, architecture notes, and workflow documentation that provide critical context. Skipping this step risks duplicating work, missing constraints, or breaking existing flows.

## How

1. List the contents of `/docs` to identify potentially relevant files.
2. Read any doc whose name or description relates to the task at hand.
3. Use the existing documentation to inform implementation decisions before writing any code.

## Examples of When This Applies

- Implementing anything related to ETA → read `ETA_CALCULATION_FEATURE.md`
- Working on Firebase hosting or deployment → read `FIREBASE_APP_HOSTING.md`
- Adding or modifying encryption → read `generali-encryption-keys.md`
