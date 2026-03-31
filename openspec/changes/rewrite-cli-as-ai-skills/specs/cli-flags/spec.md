## ADDED Requirements

### Requirement: --list flag shows available catalog

The CLI SHALL display all available skills and agents when invoked with `--list`.

#### Scenario: List all available items
- **WHEN** user runs `npx @jesusamador/ai-skills-cli@latest --list`
- **THEN** the CLI SHALL print all skills with name and description, and all agents with name and description

### Requirement: --skill flag installs one or more skills

The CLI SHALL accept `--skill <name> [name...]` to install skills to the target directory.

#### Scenario: Install a single skill
- **WHEN** user runs `--skill nestjs-clean-architecture`
- **THEN** the CLI SHALL copy the skill directory to `<dest>/skills/nestjs-clean-architecture/`

#### Scenario: Install multiple skills
- **WHEN** user runs `--skill nestjs-clean-architecture nestjs-testing-patterns`
- **THEN** the CLI SHALL copy both skill directories to `<dest>/skills/`

#### Scenario: Unknown skill name
- **WHEN** user provides a skill name that does not exist in catalog
- **THEN** the CLI SHALL print a warning for that name and continue with valid names

### Requirement: --agent flag installs one or more agents

The CLI SHALL accept `--agent <name> [name...]` to install agents to the target directory.

#### Scenario: Install a single agent
- **WHEN** user runs `--agent tech-lead-architect`
- **THEN** the CLI SHALL copy the agent file to `<dest>/agents/tech-lead-architect.md`

#### Scenario: Install multiple agents
- **WHEN** user runs `--agent tech-lead-architect senior-test-engineer`
- **THEN** the CLI SHALL copy both agent files to `<dest>/agents/`

### Requirement: --dest flag overrides default destination

The CLI SHALL accept `--dest <path>` to override the default destination directory. Default is `.claude/`.

#### Scenario: Custom destination
- **WHEN** user runs `--skill nestjs-clean-architecture --dest .cursor`
- **THEN** the CLI SHALL copy to `.cursor/skills/nestjs-clean-architecture/`

#### Scenario: Default destination
- **WHEN** user runs `--skill nestjs-clean-architecture` without `--dest`
- **THEN** the CLI SHALL copy to `.claude/skills/nestjs-clean-architecture/`

### Requirement: No flags shows help

The CLI SHALL display usage help when invoked without any flags.

#### Scenario: No arguments
- **WHEN** user runs `npx @jesusamador/ai-skills-cli@latest` with no flags
- **THEN** the CLI SHALL print usage instructions showing available flags
