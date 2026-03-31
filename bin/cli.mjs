#!/usr/bin/env node

import { install } from '../src/install.mjs';
import { list } from '../src/list.mjs';

const args = process.argv.slice(2);

function showHelp() {
  console.log(`
  @jesusamador/ai-skills-cli

  Usage:
    npx @jesusamador/ai-skills-cli --list
    npx @jesusamador/ai-skills-cli --skill <name> [name...]
    npx @jesusamador/ai-skills-cli --agent <name> [name...]

  Options:
    --list              List available skills and agents
    --skill <name>      Install one or more skills
    --agent <name>      Install one or more agents
    --dest <path>       Destination directory (default: .claude)
    --help              Show this help

  Examples:
    npx @jesusamador/ai-skills-cli --list
    npx @jesusamador/ai-skills-cli --skill nestjs-clean-architecture
    npx @jesusamador/ai-skills-cli --skill nestjs-clean-architecture nestjs-testing-patterns
    npx @jesusamador/ai-skills-cli --agent tech-lead-architect
    npx @jesusamador/ai-skills-cli --skill nestjs-clean-architecture --dest .cursor
`);
}

function parseFlags(args) {
  const flags = { skills: [], agents: [], dest: '.claude', help: false, list: false };

  let i = 0;
  while (i < args.length) {
    const arg = args[i];

    if (arg === '--help') {
      flags.help = true;
      i++;
    } else if (arg === '--list') {
      flags.list = true;
      i++;
    } else if (arg === '--dest') {
      i++;
      if (i < args.length && !args[i].startsWith('--')) {
        flags.dest = args[i];
        i++;
      }
    } else if (arg === '--skill') {
      i++;
      while (i < args.length && !args[i].startsWith('--')) {
        flags.skills.push(args[i]);
        i++;
      }
    } else if (arg === '--agent') {
      i++;
      while (i < args.length && !args[i].startsWith('--')) {
        flags.agents.push(args[i]);
        i++;
      }
    } else {
      i++;
    }
  }

  return flags;
}

const flags = parseFlags(args);

if (flags.help || args.length === 0) {
  showHelp();
  process.exit(0);
}

if (flags.list) {
  list();
  process.exit(0);
}

if (flags.skills.length === 0 && flags.agents.length === 0) {
  showHelp();
  process.exit(1);
}

try {
  install({ skills: flags.skills, agents: flags.agents, dest: flags.dest });
} catch (err) {
  console.error(`\n  Error: ${err.message}\n`);
  process.exit(1);
}
