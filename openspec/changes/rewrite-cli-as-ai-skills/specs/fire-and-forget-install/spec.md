## ADDED Requirements

### Requirement: No tracking or lock file

The CLI SHALL NOT create or read any lock file or tracking mechanism. Each invocation is independent.

#### Scenario: Install does not create lock file
- **WHEN** user installs a skill or agent
- **THEN** no `.skills-lock.json` or similar tracking file SHALL be created

### Requirement: Overwrite existing files silently

The CLI SHALL overwrite existing files when installing a skill or agent that already exists at the destination.

#### Scenario: Re-install overwrites
- **WHEN** user installs a skill that already exists at the destination
- **THEN** the CLI SHALL overwrite the existing files with the new content

### Requirement: Print installation result

The CLI SHALL print which files were installed after each invocation.

#### Scenario: Successful install output
- **WHEN** user installs one or more skills/agents successfully
- **THEN** the CLI SHALL print a confirmation line for each item installed
