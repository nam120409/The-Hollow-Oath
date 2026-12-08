// Combat resolution: player hits enemies, enemies hit player, parry / block / dodge rules.
// Telegraph language everywhere in the game: GOLD flash = parry it, RED flash = dodge it.
import { clamp, sign } from '../core/util.js';

export const Combat = {
  /** Player (or player projectile) hits an enemy / boss. Returns true if it connected. */
  hitEnemy(world, e, h) {
    if (!e.alive || !e.targetable()) return false;
    const p = world.player, od = world.data.player.oath;
    let dmg = h.dmg * (p.oathOn ? od.dmgMul : 1);
    let poiseDmg = h.poise || 0;
    if (h.counter) { dmg *= world.data.player.counter.dmgMul; poiseDmg += 999; }
    const exposed = e.state === 'stagger' || e.state === 'crash';
    if (exposed) dmg *= 1.5;
    else if (e.def.hitMul && e.state !== 'recover') dmg *= e.def.hitMul; // the Bellkeeper only truly bleeds when open

    let armorHit = false, armorBroke = false;
    if (e.armor > 0) {
      armorHit = true;
      if (h.armorBreak) { e.armor -= dmg * 1.2; dmg *= 0.6; } else { e.armor -= dmg * 0.15; dmg *= 0.2; }
      if (e.armor <= 0) { e.armor = 0; e.armorBroken = true; armorBroke = true; poiseDmg += 999; }
    }

    e.hp -= dmg;
    e.flash = 0.1;
    e.lastHitDir = h.dirX;
    if (e.poiseDamage) e.poiseDamage(poiseDmg);

    const fx = world.fx, au = world.audio;
    fx.number(e.cx, e.y - 2, String(Math.max(1, Math.round(dmg))), h.counter ? '#ffd75a' : armorHit && !armorBroke ? '#777485' : exposed ? '#ff5a4a' : '#cfcbd8');
    if (armorHit && !armorBroke) { au.play('hitArmor'); fx.hitSpark(h.x, h.y, h.dirX, 0.8, '#ffd75a'); }
    else { au.play(h.counter ? 'counter' : 'hitFlesh', { vol: 0.6 + (h.hitstop || 0) * 3 }); if (h.counter) fx.counterBurst(h.x, h.y, h.dirX); else fx.hitSpark(h.x, h.y, h.dirX, 0.6 + (h.hitstop || 0) * 6, '#ff5a4a'); }
    if (armorBroke) { au.play('armorBreak'); fx.sparkBurst(e.cx, e.cy, 18, '#ffd75a', 110); fx.screenFlash('#ffd75a', 0.3, 0.1); p.addOath(od.perHeavyBreak); }
    if (h.counter) { au.play('counterHit'); p.addOath(od.perCounter); world.emit('counter'); }

    world.hitstop(h.counter ? 0.14 : (h.hitstop || 0.04));
    world.camera.addTrauma(h.shake || 0.1);
    world.camera.kick(h.dirX * (h.shake || 0.1) * 6, 0);

    if (e.hp <= 0) { e.die(h); return true; }
    e.onHit(h, { armorHit, armorBroke, exposed });
    return true;
  },

  /** An enemy attack tries to hurt the player. Returns 'hit' | 'parried' | 'blocked' | 'dodged' | 'none'. */
  hurtPlayer(world, atk) {
    const p = world.player;
    if (!p.alive || world.mode !== 'play') return 'none';
    if (p.dashInvuln > 0 || p.iframes > 0) return 'dodged';
    if (p.state === 'parry' && p.parryActive && atk.parryable !== false) {
      if (p.inPerfectWindow) return this.perfectParry(world, atk);
      return this.block(world, atk);
    }
    return this.damagePlayer(world, atk);
  },

  perfectParry(world, atk) {
    const p = world.player;
    p.onPerfectParry();
    const x = (p.cx + (atk.srcX ?? p.cx + p.facing * 10)) / 2, y = p.cy - 2;
    const fx = world.fx, au = world.audio;
    fx.parryFlash(x, y, true, p.facing);
    au.play('parryPerfect');
    world.hitstop(0.14);
    world.camera.addTrauma(0.4);
    fx.screenFlash('#fff1b0', 0.28, 0.09);
    fx.number(p.cx, p.y - 6, 'PARRY', '#ffd75a');
    world.emit('parry');
    if (atk.proj) atk.proj.reflect(world);
    if (atk.src && atk.src.onParried) atk.src.onParried(atk);
    return 'parried';
  },

  block(world, atk) {
    const p = world.player;
    const dmg = Math.max(1, Math.round(atk.dmg * (1 - world.data.player.parry.blockReduce)));
    p.hp -= dmg;
    const fx = world.fx;
    fx.parryFlash(p.cx + p.facing * 8, p.cy, false, p.facing);
    world.audio.play('block');
    world.camera.addTrauma(0.22);
    world.hitstop(0.05);
    fx.number(p.cx, p.y - 4, String(dmg), '#a19eb0');
    p.vx = -sign(atk.dirX || p.facing) * -60 * (atk.knock ? clamp(atk.knock / 150, 0.5, 1.5) : 1);
    if (atk.proj) atk.proj.destroy(world);
    if (atk.src && atk.src.onBlocked) atk.src.onBlocked(atk);
    if (p.hp <= 0) p.die();
    return 'blocked';
  },

  damagePlayer(world, atk) {
    const p = world.player;
    let dmg = atk.dmg;
    // In Oathbreaker mode the executioner endures a little more.
    if (p.oathOn) dmg *= 0.85;
    dmg = Math.max(1, Math.round(dmg));
    p.hp -= dmg;
    p.onDamaged(atk.dirX || -p.facing, atk.knock || 100);
    const fx = world.fx;
    fx.hitSpark(p.cx, p.cy, atk.dirX || 1, 0.8, '#d42a3c');
    fx.number(p.cx, p.y - 4, String(dmg), '#ff5a4a');
    fx.screenFlash('#a8142a', 0.22, 0.12);
    world.audio.play('hurt');
    world.hitstop(0.09);
    world.camera.addTrauma(0.5);
    world.camera.kick((atk.dirX || 1) * 3, 0);
    world.emit('playerHurt', dmg);
    return 'hit';
  },

  environmentDamage(world, dmg, dirX, kind) {
    const p = world.player;
    if (!p.alive) return;
    p.hp -= dmg;
    p.onDamaged(dirX, 100);
    if (p.alive && kind === 'spikes') { p.vy = -200; p.vx = dirX * 70; }
    world.fx.hitSpark(p.cx, p.cy, dirX, 0.6, kind === 'fire' ? '#ff9a3a' : '#d42a3c');
    world.fx.number(p.cx, p.y - 4, String(dmg), '#ff5a4a');
    world.audio.play('hurt');
    world.camera.addTrauma(0.35);
  },
};
