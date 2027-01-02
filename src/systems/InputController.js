const Phaser = globalThis.Phaser;
import { CommandBuffer } from './CommandBuffer.js';

export class InputController {
    constructor(scene, fighter, keys) {
        this.scene = scene;
        this.fighter = fighter;
        this.keys = keys;
        this.commands = new CommandBuffer();
    }

    update(time, opponent, combatSystem) {
        const fighter = this.fighter;

        if (fighter.specialLock) {
            fighter.body.setVelocity(0, 0);
            return;
        }

        // Apanhando: sem controle até a reação terminar,
        // só o empurrão do golpe desacelerando.
        if (time < fighter.hurtUntil && fighter.isOnGround) {
            fighter.body.setVelocityX(fighter.body.velocity.x * 0.85);
            return;
        }

        const onGround = fighter.isOnGround;

        const forwardKey = fighter.direction === 1
            ? this.keys.right
            : this.keys.left;

        const backwardKey = fighter.direction === 1
            ? this.keys.left
            : this.keys.right;

        if (this.keys.down.isDown) {
            this.commands.register('DOWN', time);
        } else if (forwardKey.isDown) {
            this.commands.register('FORWARD', time);
        } else if (backwardKey.isDown) {
            this.commands.register('BACK', time);
        }

        fighter.isCrouching =
            this.keys.down.isDown &&
            onGround &&
            !fighter.isAttacking;

        fighter.isBlocking =
            backwardKey.isDown &&
            !fighter.isAttacking;

        if (!fighter.isAttacking) {
            if (fighter.isCrouching) {
                fighter.body.setVelocityX(0);
            } else if (this.keys.left.isDown) {
                fighter.body.setVelocityX(-220);
            } else if (this.keys.right.isDown) {
                fighter.body.setVelocityX(220);
            } else {
                fighter.body.setVelocityX(0);
            }
        }

        if (
            Phaser.Input.Keyboard.JustDown(this.keys.jump) &&
            onGround &&
            !fighter.isCrouching &&
            !fighter.isAttacking
        ) {
            const jumpDirection = this.keys.left.isDown
                ? -1
                : this.keys.right.isDown
                    ? 1
                    : 0;
            fighter.startJump(
                jumpDirection === 0
                    ? null
                    : jumpDirection === fighter.direction
                        ? 'front'
                        : 'back'
            );
            fighter.body.setVelocityY(-520);
        }

        // Provocação (taunt): T no jogador 1, L no jogador 2.
        if (
            this.keys.taunt &&
            Phaser.Input.Keyboard.JustDown(this.keys.taunt) &&
            onGround &&
            !fighter.isAttacking &&
            !fighter.isCrouching
        ) {
            fighter.tauntUntil = time + 900;
            fighter.body.setVelocityX(0);
            fighter.playAnimation('taunt', false);
        }

        if (
            Phaser.Input.Keyboard.JustDown(this.keys.punch) &&
            !fighter.isAttacking
        ) {
            combatSystem.handlePunch(
                fighter,
                opponent,
                this.commands,
                time
            );
        }

        if (
            Phaser.Input.Keyboard.JustDown(this.keys.kick) &&
            !fighter.isAttacking
        ) {
            combatSystem.handleKick(
                fighter,
                opponent,
                this.commands,
                time
            );
        }
    }
}
