const Phaser = globalThis.Phaser;

export class Fighter extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y, character, direction = 1) {
        const idle = character.animations.idle;

        super(scene, x, y, idle.texture, 0);

        this.character = character;
        this.name = character.name;
        this.direction = direction;
        this.groundY = y;
        this.currentAnimation = null;
        // Os novos sprites têm 745px de altura em todos os golpes.
        // 745 * 0.2413 ≈ 180px, mantendo a escala aparente anterior.
        this.baseScale = 0.2413;
        this.specialScale = 0.2413;
        this.groundedSpecial = false;

        this.health = 100;
        this.isAttacking = false;
        this.isBlocking = false;
        this.isCrouching = false;
        this.canUseSpecial = true;
        this.hitStreak = 0;
        this.lastHitAt = -Infinity;

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.setScale(this.baseScale);
        this.setOrigin(0.5, 1);

        this.configureBody();
        this.body.setCollideWorldBounds(true);

        this.shield = scene.add
            .rectangle(x, y, 10, 95, 0xffffff, 0.85)
            .setVisible(false);

        this.playAnimation('idle', true);
    }

    configureBody() {
        // setSize/setOffset usam pixels da textura (antes da escala de
        // 0.2413), então o corpo físico mede ~11,6 x 30,2px na tela.
        // O offset precisa alinhar a base do corpo com a base do sprite
        // (origem 0.5, 1 = pés). Sem isso, o corpo ficava centrado no
        // sprite: os pés repousavam em y=374,8, mas o Hadouken travava o
        // lutador em groundY=300, fazendo-o subir ~75px ao lançar o golpe.
        const idle = this.character.animations.idle;
        const bodyWidth = 48;
        const bodyHeight = 125;

        this.body.setSize(bodyWidth, bodyHeight, false);
        this.body.setOffset(
            (idle.frameWidth - bodyWidth) / 2,
            idle.frameHeight - bodyHeight
        );
        this.body.updateFromGameObject();
    }

    preUpdate(time, delta) {
        if (this.groundedSpecial) {
            this.setOrigin(0.5, 1);
            this.setY(this.groundY);
        }

        super.preUpdate(time, delta);

        if (this.groundedSpecial) {
            this.setOrigin(0.5, 1);
            this.setY(this.groundY);
            this.body.updateFromGameObject();
            this.body.enable = false;
            this.body.setVelocity(0, 0);
        }
    }

    get isOnGround() {
        return this.body.touching.down || this.body.blocked.down;
    }

    get isGroundedForSpecial() {
        return Math.abs(this.y - this.groundY) < 8;
    }

    playAnimation(name, ignoreIfPlaying = true) {
        const animationKey = `${this.character.id}-${name}`;

        if (!this.scene.anims.exists(animationKey)) {
            return;
        }

        if (ignoreIfPlaying && this.currentAnimation === animationKey) {
            return;
        }

        this.currentAnimation = animationKey;
        this.play(animationKey, true);
    }

    playSpecialAnimation(name) {
        this.playAnimation(name, false);
    }

    playIdleAnimation() {
        this.playAnimation('idle');
    }

    resetForRound(x, y, direction) {
        this.groundY = y;
        this.setPosition(x, y);
        this.body.enable = true;
        this.body.setVelocity(0, 0);
        this.configureBody();

        this.health = 100;
        this.direction = direction;
        this.isAttacking = false;
        this.isBlocking = false;
        this.isCrouching = false;
        this.groundedSpecial = false;
        this.canUseSpecial = true;
        this.hitStreak = 0;
        this.lastHitAt = -Infinity;
        this.rotation = 0;
        this.body.setAllowGravity(true);
        this.body.moves = true;
        this.setScale(this.baseScale);

        this.setActive(true);
        this.setVisible(true);
        this.setFlipX(direction === -1);
        this.playAnimation('idle', false);
    }

    snapToGround() {
        this.body.setVelocity(0, 0);
        this.setY(this.groundY);
        this.body.updateFromGameObject();
    }

    beginGroundedSpecial() {
        this.groundedSpecial = true;
        this.body.setAllowGravity(false);
        this.body.moves = false;
        this.body.enable = false;
        this.setOrigin(0.5, 1);
        this.setScale(this.specialScale);
        this.setY(this.groundY);
        this.body.updateFromGameObject();
        this.body.setVelocity(0, 0);
    }

    endGroundedSpecial() {
        this.groundedSpecial = false;
        this.body.setAllowGravity(true);
        this.body.moves = true;
        this.body.enable = true;
        this.setScale(this.baseScale);
        this.setY(this.groundY);
        this.body.setVelocity(0, 0);
        this.body.updateFromGameObject();
    }

    updateVisual() {
        if (!this.active) {
            return;
        }

        this.setFlipX(this.direction === -1);

        if (this.groundedSpecial) {
            this.setY(this.groundY);
        }

        this.shield
            .setVisible(this.isBlocking)
            .setPosition(
                this.x + 48 * this.direction,
                this.y - 90
            );

        if (this.isAttacking) {
            return;
        }

        const moving = Math.abs(this.body.velocity.x) > 15;

        if (this.isOnGround && moving && !this.isCrouching) {
            this.playAnimation('walk');
        } else {
            this.playAnimation('idle');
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

        if (this.groundedSpecial) {
            this.body.setVelocity(0, 0);
            return this.health <= 0;
        }

        const heavyHit = this.hitStreak >= 4 && !this.isBlocking;

        if (heavyHit) {
            this.body.setVelocity(300 * direction, -280);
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
