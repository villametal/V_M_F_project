const Phaser = globalThis.Phaser;

export class Fighter extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y, character, direction = 1) {
    super(
        scene,
        x,
        y,
        character.texture,
        0
    );

    this.character = character;
    this.name = character.name;
    this.direction = direction;

    this.health = 100;
    this.isAttacking = false;
    this.isBlocking = false;
    this.isCrouching = false;
    this.canUseSpecial = true;
    this.hitStreak = 0;
    this.lastHitAt = -Infinity;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDisplaySize(180, 180);
    this.setOrigin(0.5, 1);

    this.body.setSize(48, 125);
    this.body.setCollideWorldBounds(true);

    this.shield = scene.add
        .rectangle(x, y, 10, 95, 0xffffff, 0.85)
        .setVisible(false);

    this.playIdleAnimation();
}

    get isOnGround() {
        return this.body.touching.down;
    }

    playIdleAnimation() {
    const animationKey = `${this.character.id}-idle`;

    if (this.scene.anims.exists(animationKey)) {
        this.play(animationKey, true);
    }
}

    resetForRound(x, y, direction) {
        this.setPosition(x, y);

    this.body.enable = true;
    this.body.setVelocity(0, 0);
    this.body.setSize(48, 125);

    this.health = 100;
    this.direction = direction;
    this.isAttacking = false;
    this.isBlocking = false;
    this.isCrouching = false;
    this.canUseSpecial = true;
    this.hitStreak = 0;
    this.lastHitAt = -Infinity;
    this.rotation = 0;

    this.setActive(true);
    this.setVisible(true);

    this.playIdleAnimation();
    }

    updateVisual() {
        if (!this.active) {
        return;
    }

    this.setFlipX(this.direction === -1);

    this.shield
        .setVisible(this.isBlocking)
        .setPosition(
            this.x + 48 * this.direction,
            this.y - 90
        );

    if (!this.isAttacking) {
        this.playIdleAnimation();
    }
}

    receiveDamage(amount, direction, time = 0) {
        if (time - this.lastHitAt > 800) {
            this.hitStreak = 0;
        }

        this.hitStreak++;
        this.lastHitAt = time;

        const finalDamage = this.isBlocking
            ? Math.ceil(amount * 0.2)
            : amount;

        this.health = Math.max(
            0,
            this.health - Math.max(0, Number(finalDamage) || 0)
        );

        const heavyHit = this.hitStreak >= 4 && !this.isBlocking;

        if (heavyHit) {
            this.body.setVelocity(
                300 * direction,
                -280
            );
            this.hitStreak = 0;
        } else {
            this.body.setVelocityX(
                (this.isBlocking ? 80 : 160) * direction
            );
        }

        return this.health <= 0;
    }

    destroy(fromScene) {
        if (this.shield && this.shield.active) {
            this.shield.destroy();
        }

        super.destroy(fromScene);
    }
}
