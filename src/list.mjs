import { loadCatalog } from './catalog.mjs';

export function list() {
  const catalog = loadCatalog();

  console.log('\n  Skills:\n');
  for (const skill of catalog.skills) {
    console.log(`    ${skill.name.padEnd(32)} ${skill.description}`);
  }

  console.log('\n  Agents:\n');
  for (const agent of catalog.agents) {
    console.log(`    ${agent.name.padEnd(32)} ${agent.description}`);
  }

  console.log();
}
