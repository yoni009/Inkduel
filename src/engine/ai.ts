import { AIDifficulty, FighterRuntime, InputSnapshot } from './types';

export function emptyInput(): InputSnapshot {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    light: false,
    heavy: false,
    dash: false,
    guard: false,
    special: false,
  };
}

export class FighterAI {
  private decisionCooldown = 0;
  private currentAction:
    | 'APPROACH'
    | 'RETREAT'
    | 'ATTACK_LIGHT'
    | 'ATTACK_HEAVY'
    | 'SPECIAL'
    | 'PARRY'
    | 'JUMP'
    | 'WAIT' = 'APPROACH';

  public computeInput(
    self: FighterRuntime,
    target: FighterRuntime,
    difficulty: AIDifficulty,
    isTrainingDummy: boolean
  ): InputSnapshot {
    const inp = emptyInput();
    if (isTrainingDummy) {
      if (self.x < -380) inp.right = true;
      if (self.x > 380) inp.left = true;
      if (self.y > 40 && self.jumpsRemaining > 0) inp.up = true;
      if (self.state === 'LEDGE_HANG') inp.up = true;
      return inp;
    }

    const dx = target.x - self.x;
    const dy = target.y - self.y;
    const absDx = Math.abs(dx);

    // Ledge recovery
    if (self.state === 'LEDGE_HANG') {
      if (self.stateFrame > 10) {
        if (absDx < 85 && Math.random() < 0.45) inp.light = !self.prevInput.light;
        else if (Math.random() < 0.5) inp.up = !self.prevInput.up;
        else if (self.ledgeSide === 'left') inp.right = true;
        else inp.left = true;
      }
      return inp;
    }

    // Wall slide -> Wall jump back up!
    if (self.state === 'WALL_SLIDE') {
      if (self.wallSide === 'left') inp.right = true;
      else inp.left = true;
      if (self.stateFrame > 5) {
        inp.up = !self.prevInput.up;
      }
      return inp;
    }

    // Wake-up / Ukemi reaction
    if (self.state === 'KNOCKDOWN') {
      if (self.stateFrame > 14 && absDx < 95) {
        inp.light = !self.prevInput.light;
      } else if (self.stateFrame < 4 && Math.random() < 0.4) {
        inp.guard = true;
      }
      return inp;
    }

    // Off-stage recovery priority (triple jump -> wall slide -> directional air dodge -> Recovery up-special)
    if (Math.abs(self.x) > 410 || self.y > 45) {
      if (self.x > 0) inp.left = true;
      else inp.right = true;

      if (self.y > -20 && self.jumpsRemaining > 0 && self.vy > -1) {
        inp.up = !self.prevInput.up;
      } else if (self.jumpsRemaining === 0 && !self.recoveryUsedInAir && self.y > 10 && self.vy > 0) {
        inp.up = true;
        inp.special = !self.prevInput.special;
      }

      if ((Math.abs(self.x) > 460 || self.y > 70) && self.state === 'AIRBORNE' && self.airDodgeCooldown === 0) {
        inp.dash = !self.prevInput.dash;
        if (self.y > 20) inp.up = true;
      }
      return inp;
    }

    const reactionMult = difficulty === 'master' ? 1.0 : difficulty === 'fierce' ? 0.72 : 0.42;

    if (this.decisionCooldown > 0) {
      this.decisionCooldown--;
    } else {
      const roll = Math.random();
      const targetAttacking = target.state.startsWith('ATTACK_');

      if (self.superMeter >= 100 && absDx < 195 && Math.abs(dy) < 90 && roll < 0.65 * reactionMult) {
        this.currentAction = 'SPECIAL';
        this.decisionCooldown = 14;
      } else if (targetAttacking && absDx < 130 && roll < 0.46 * reactionMult) {
        this.currentAction = Math.random() < 0.6 ? 'PARRY' : 'RETREAT';
        this.decisionCooldown = difficulty === 'master' ? 10 : 16;
      } else if (absDx > 165) {
        this.currentAction = roll < 0.78 ? 'APPROACH' : 'JUMP';
        this.decisionCooldown = 14 + Math.floor(Math.random() * 12);
      } else if (absDx > 95) {
        if (roll < 0.35 * reactionMult) {
          this.currentAction = 'ATTACK_HEAVY';
        } else if (roll < 0.65 * reactionMult) {
          this.currentAction = 'SPECIAL';
        } else {
          this.currentAction = 'APPROACH';
        }
        this.decisionCooldown = 12;
      } else {
        if (roll < 0.52 * reactionMult) {
          this.currentAction = 'ATTACK_LIGHT';
        } else if (roll < 0.74 * reactionMult) {
          this.currentAction = 'ATTACK_HEAVY';
        } else if (roll < 0.88 * reactionMult) {
          this.currentAction = 'SPECIAL';
        } else {
          this.currentAction = 'RETREAT';
        }
        this.decisionCooldown = difficulty === 'master' ? 8 : 15;
      }
    }

    // Opportunistic aerial follow-ups & chase dodges
    if (self.state === 'AIRBORNE' && absDx < 92 && Math.abs(dy) < 75 && Math.random() < 0.22 * reactionMult) {
      if (dx > 12) inp.right = true;
      else if (dx < -12) inp.left = true;
      if (dy > 38) inp.down = true;
      else if (dy < -42) inp.up = true;
      if (Math.random() < 0.7) inp.light = !self.prevInput.light;
      else inp.heavy = !self.prevInput.heavy;
      return inp;
    }

    if (this.currentAction === 'APPROACH') {
      if (dx > 28) inp.right = true;
      else if (dx < -28) inp.left = true;
      if (dy < -85 && (self.grounded || self.jumpsRemaining > 0) && Math.random() < 0.14) {
        inp.up = !self.prevInput.up;
      }
      if (
        (absDx > 240 && Math.random() < 0.05 * reactionMult) ||
        (self.chaseDodgeTimer > 0 && absDx > 90 && Math.random() < 0.3 * reactionMult)
      ) {
        inp.dash = !self.prevInput.dash;
      }
    } else if (this.currentAction === 'RETREAT') {
      if (dx > 0) inp.left = true;
      else inp.right = true;
      if (Math.random() < 0.12) inp.dash = !self.prevInput.dash;
    } else if (this.currentAction === 'JUMP') {
      if (dx > 0) inp.right = true;
      else inp.left = true;
      inp.up = !self.prevInput.up;
      this.currentAction = 'APPROACH';
    } else if (this.currentAction === 'PARRY') {
      inp.guard = true;
    } else if (this.currentAction === 'ATTACK_LIGHT') {
      if (dx > 0) inp.right = true;
      else inp.left = true;
      if (dy < -45) inp.up = true;
      else if (Math.random() < 0.28) inp.down = true;
      inp.light = !self.prevInput.light;
    } else if (this.currentAction === 'ATTACK_HEAVY') {
      if (dx > 0) inp.right = true;
      else inp.left = true;
      if (dy < -50) inp.up = true;
      else if (!self.grounded && dy > 45) inp.down = true;
      inp.heavy = !self.prevInput.heavy;
      this.currentAction = 'WAIT';
    } else if (this.currentAction === 'SPECIAL') {
      if (dx > 0) inp.right = true;
      else inp.left = true;
      inp.special = !self.prevInput.special;
      this.currentAction = 'WAIT';
    }

    return inp;
  }
}
