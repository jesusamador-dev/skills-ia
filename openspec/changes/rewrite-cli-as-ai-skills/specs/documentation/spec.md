## MODIFIED Requirements

### Requirement: Project description is technology-agnostic

The package.json `description` and README.md general framing SHALL NOT reference any specific LLM tool (e.g., Claude Code) as the project's sole scope. The project identity MUST be LLM-agnostic. The default destination MAY reference `.claude/` as a convention, but the CLI MUST support alternative destinations via `--dest`.

#### Scenario: package.json identity
- **WHEN** a user reads the `description` field in package.json
- **THEN** it SHALL describe the project as a CLI for AI coding skills and agents

#### Scenario: README follows community standard
- **WHEN** a user reads the README.md
- **THEN** it SHALL follow a standard npm package format: title, description, installation via npx, usage with flags, available catalog, how it works, license

#### Scenario: README shows npx as primary usage
- **WHEN** a user reads the installation section
- **THEN** npx SHALL be presented as the primary way to use the CLI
