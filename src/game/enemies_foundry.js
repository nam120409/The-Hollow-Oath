// The Ashen Foundry enemies. Same state machine and tells as the Sanctuary bodies they reuse (GOLD = parry, RED = dodge), with faster, harder numbers in data/foundry.json.
//   FORGEHAND - halberd-carrying forge guard: quick parryable thrust, wide low sweep.
//   SLAGBRUTE - ELITE / miniboss: a statue of slag that wakes when you pass; armoured, slow, red overhead slam, gold backhand. Shows a big health bar.
import { Warden, Mourner } from './enemies_sanctum.js';

export const FOUNDRY_TYPES = new Set(['forgehand', 'slagbrute']);
export class Forgehand extends Warden {}
export class Slagbrute extends Mourner {}
export function createFoundryEnemy(world, spawn, index) {
  switch (spawn.type) {
    case 'forgehand': return new Forgehand(world, 'forgehand', spawn, index);
    case 'slagbrute': return new Slagbrute(world, 'slagbrute', spawn, index);
    default: throw new Error('Unknown foundry enemy type ' + spawn.type);
  }
}
