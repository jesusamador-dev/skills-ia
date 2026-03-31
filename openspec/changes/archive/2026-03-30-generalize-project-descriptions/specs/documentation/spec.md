## ADDED Requirements

### Requirement: Project description is technology-agnostic

The package.json `description` and README.md general framing SHALL NOT reference any specific technology (e.g., NestJS) as the project's scope. The current skill catalog MAY list technology-specific skills, but the project identity MUST remain general.

#### Scenario: package.json description
- **WHEN** a user reads the `description` field in package.json
- **THEN** it SHALL describe the project as a CLI for Claude Code skills and agents without mentioning a specific framework

#### Scenario: README header and introduction
- **WHEN** a user reads the README.md header and first paragraph
- **THEN** the project SHALL be described as a general-purpose skills/agents manager for Claude Code

#### Scenario: Existing catalog remains visible
- **WHEN** a user reads the README.md skills/agents tables
- **THEN** the current NestJS-focused skills and agents SHALL still be listed as available content
