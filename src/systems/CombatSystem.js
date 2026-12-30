const Phaser = globalThis.Phaser;

export class CombatSystem {
    constructor(scene, projectileGroup, onDamage) {
        this.scene = scene;
        this.projectiles = projectileGroup;
        this.onDamage = onDamage;
    }

    handlePunch(attacker, target, commands, time) {
        if (commands.hasSequence(['FORWARD', 'DOWN', 'FORWARD'], time, 600)) {
            commands.clear();
            this.shoryuken(attacker, target);
        } else if (
            commands.hasSequence(['DOWN', 'FORWARD'], time, 450) &&
            attacker.canUseSpecial
        ) {
            commands.clear();
            this.hadouken(attacker);
        } else {
            this.basicAttack(attacker, target, 'punch');
        }
    }

    handleKick(attacker, target, commands, time) {
        if (commands.hasSequence(['DOWN', 'BACK'], time, 450)) {
            commands.clear();
            this.tatsumaki(attacker, target);
        } else {
            this.basicAttack(attacker, target, 'kick');
        }
    }

    createTemporaryHitbox(
        attacker,
        target,
        x,
        y,
        width,
        height,
        color,
        alpha = 1,
        updatePosition = null
    ) {
        const hitbox = this.scene.add.rectangle(
            x,
            y,
            width,
            height,
            color,
            alpha
        );

        hitbox.setVisible(false);

        const checkCollision = () => {
            if (!hitbox.active || hitbox.hasHit || !target.active) {
                return;
            }

            if (updatePosition) {
                updatePosition(hitbox);
            }

            const hit = Phaser.Geom.Intersects.RectangleToRectangle(
                hitbox.getBounds(),
                target.getBounds()
            );

            if (hit) {
                hitbox.hasHit = true;
                this.onDamage(target, hitbox.damage, attacker.direction);
            }
        };

        const checkEvent = this.scene.time.addEvent({
            delay: 16,
            loop: true,
            callback: checkCollision
        });

        hitbox.destroyWithEvent = () => {
            if (checkEvent && checkEvent.active) {
                checkEvent.remove(false);
            }

            if (hitbox.active) {
                hitbox.destroy();
            }
        };

        return hitbox;
    }

    basicAttack(attacker, target, type) {
        if (attacker.isAttacking) return;

        attacker.isAttacking = true;

        const isKick = type === 'kick';
        const damage = isKick ? 14 : 9;
        const duration = isKick ? 230 : 150;
        const color = isKick ? 0xff9f43 : 0xf1c40f;
        const xOffset = isKick ? 65 : 48;
        const yOffset = isKick ? 15 : -15;
        const width = isKick ? 62 : 48;

        const hitbox = this.createTemporaryHitbox(
            attacker,
            target,
            attacker.x + xOffset * attacker.direction,
            attacker.y + yOffset,
            width,
            20,
            color
        );

        hitbox.damage = damage;

        this.scene.time.delayedCall(duration, () => {
            hitbox.destroyWithEvent();
            attacker.isAttacking = false;
        });
    }

    hadouken(attacker) {
        if (!attacker.canUseSpecial || attacker.isAttacking) return;

        attacker.canUseSpecial = false;
        attacker.isAttacking = true;
        attacker.isCrouching = false;
        attacker.playSpecialAnimation('hadouken');

        const projectile = this.projectiles.create(
            attacker.x + 55 * attacker.direction,
            attacker.y - 90,
            'hadouken-projectile',
            0
        );

        projectile.setScale(0.22);
        projectile.setOrigin(0.5, 0.5);
        projectile.setFlipX(attacker.direction === -1);
        projectile.play('hadouken-projectile-fly');
        projectile.owner = attacker;
        projectile.direction = attacker.direction;
        projectile.hasHit = false;
        projectile.body.setAllowGravity(false);
        projectile.body.setVelocityX(460 * attacker.direction);

        this.scene.time.delayedCall(420, () => {
            if (attacker.active) {
                attacker.isAttacking = false;
            }
        });

        this.scene.time.delayedCall(1200, () => {
            attacker.canUseSpecial = true;
        });

        this.scene.time.delayedCall(2500, () => {
            if (projectile.active) {
                projectile.destroy();
            }
        });
    }

    shoryuken(attacker, target) {
        if (attacker.isAttacking || !attacker.isOnGround) return;

        attacker.isAttacking = true;
        attacker.isCrouching = false;
        attacker.body.setVelocityY(-560);
        attacker.body.setVelocityX(140 * attacker.direction);

        const hitbox = this.createTemporaryHitbox(
            attacker,
            target,
            attacker.x + 32 * attacker.direction,
            attacker.y - 10,
            40,
            95,
            0xff4757,
            0.9
        );

        hitbox.damage = 22;

        this.scene.time.delayedCall(320, () => {
            hitbox.destroyWithEvent();
            attacker.isAttacking = false;
        });
    }

    tatsumaki(attacker, target) {
        if (attacker.isAttacking) return;

        attacker.isAttacking = true;
        attacker.isCrouching = false;
        attacker.body.setVelocityY(-320);
        attacker.body.setVelocityX(440 * attacker.direction);

        const hitbox = this.createTemporaryHitbox(
            attacker,
            target,
            attacker.x,
            attacker.y - 5,
            110,
            42,
            0x9b59b6,
            0.85,
            currentHitbox => {
                currentHitbox.setPosition(
                    attacker.x,
                    attacker.y - 5
                );
                attacker.rotation += 0.35;
            }
        );

        hitbox.damage = 18;

        this.scene.time.delayedCall(850, () => {
            hitbox.destroyWithEvent();
            attacker.body.setVelocityX(0);
            attacker.rotation = 0;
            attacker.isAttacking = false;
        });
    }
}
