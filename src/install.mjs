import { join } from 'node:path';
import { existsSync, copyFileSync } from 'node:fs';
import { loadCatalog, getRoot } from './catalog.mjs';
import { copyDir, ensureDir } from './fs.mjs';

export function install({ skills = [], agents = [], dest = '.claude' }) {
  const catalog = loadCatalog();
  const root = getRoot();
  const projectDir = process.cwd();

  const skillNames = new Set(catalog.skills.map(s => s.name));
  const agentMap = new Map(catalog.agents.map(a => [a.name, a]));

  let installed = 0;

  for (const name of skills) {
    if (!skillNames.has(name)) {
      console.log(`  ⚠ Unknown skill: ${name}`);
      continue;
    }

    const src = join(root, 'skills', name);
    const target = join(projectDir, dest, 'skills', name);

    if (!existsSync(src)) {
      console.log(`  ✗ Skill source not found: ${name}`);
      continue;
    }

    ensureDir(target);
    copyDir(src, target);
    console.log(`  ✓ ${name} → ${dest}/skills/${name}/`);
    installed++;
  }

  for (const name of agents) {
    const agent = agentMap.get(name);
    if (!agent) {
      console.log(`  ⚠ Unknown agent: ${name}`);
      continue;
    }

    const src = join(root, 'agents', agent.file);
    const target = join(projectDir, dest, 'agents', agent.file);

    if (!existsSync(src)) {
      console.log(`  ✗ Agent source not found: ${name}`);
      continue;
    }

    ensureDir(join(projectDir, dest, 'agents'));
    copyFileSync(src, target);
    console.log(`  ✓ ${name} → ${dest}/agents/${agent.file}`);
    installed++;
  }

  if (installed > 0) {
    console.log(`\n  ${installed} item(s) installed.\n`);
  } else {
    console.log(`\n  Nothing installed.\n`);
  }
}
