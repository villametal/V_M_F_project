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
        this.currentAnimationName = 'idle';
        // Pulo: frame 0 no impulso, frame 1 no ar, frame 0 na
        // recuperação ao pousar (ver startJump/updateVisual).
        this.jumping = false;
        this.airborne = false;
        this.jumpStartedAt = -Infinity;
        this.jumpRecoveryUntil = 0;
        // Mantém a animação do golpe até o fim, mesmo se o lutador
        // já puder agir de novo (ex.: Shoryuken ainda subindo).
        this.attackAnimationUntil = 0;
        // Os novos sprites têm 745px de altura em todos os golpes.
        // 745 * 0.2413 ≈ 180px, mantendo a escala aparente anterior.
        this.baseScale = 0.2413;
        this.specialScale = 0.2413;
        // Trava de posição durante o Hadouken: no chão, trava nos pés
        // no palco; no ar, o lutador para no ar onde acionou o golpe.
        this.specialLock = false;
        this.specialLockX = x;
        this.specialLockY = y;
        // Um especial por salto: evita voar repetindo Shoryuken/Tatsumaki
        // no ar. É liberado de novo ao pousar (ver preUpdate).
        this.airSpecialUsed = false;
        this.wasOnGround = false;

        this.health = 100;
        this.isAttacking = false;
        this.isBlocking = false;
        this.isCrouching = false;
        this.knockedOut = false;
        this.hurtUntil = 0;
        this.hurtCrouching = false;
        this.victorious = false;
        this.tauntUntil = 0;
        this.canUseSpecial = true;
        this.hitStreak = 0;
        this.lastHitAt = -Infinity;

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.setScale(this.baseScale);
        this.setOrigin(0.5, 1);

        this.configureBody();
        this.body.setCollideWorldBounds(true);

        this.playAnimation('idle', true);
    }

    configureBody() {
        // setSize/setOffset usam pixels da textura (antes da escala de
        // 0.2413), então o corpo físico mede ~11,6 x 30,2px na tela.
        // O offset precisa alinhar a base do corpo com os pés do sprite
        // (a posição y do lutador), seja qual for a animação atual:
        // cada folha tem frame e originY próprios. Sem isso, o corpo
        // ficava centrado no sprite e o lutador subia ao lançar golpes.
        const animation = this.character.animations[this.currentAnimationName] ||
            this.character.animations.idle;
        const bodyWidth = 48;
        const bodyHeight = 125;

        this.body.setSize(bodyWidth, bodyHeight, false);
        this.body.setOffset(
            animation.frameWidth / 2 - bodyWidth / 2,
            (animation.originY ?? 1) * animation.frameHeight - bodyHeight
        );
        this.body.updateFromGameObject();
    }

    preUpdate(time, delta) {
        const onGround = this.isOnGround;

        // Pousou neste frame: libera o especial aéreo do próximo salto.
        // (Só na transição ar -> chão, para um especial lançado do chão
        // que ergue o lutador não ser liberado de novo no mesmo salto.)
        if (!onGround && this.y < this.groundY - 20) {
            this.airborne = true;
        }

        if (onGround && !this.wasOnGround) {
            this.airSpecialUsed = false;

            if (this.airborne && this.y >= this.groundY - 8) {
                // Pouso (pulo, Shoryuken, Tatsumaki, queda): frame 0
                // como recuperação, sem deslizar ao tocar o chão.
                this.airborne = false;
                this.jumping = false;
                this.jumpRecoveryUntil = time + 320;

                if (!this.isAttacking) {
                    this.body.setVelocityX(0);
                }
            }
        }

        this.wasOnGround = onGround;

        if (this.specialLock) {
            this.setOrigin(0.5, 1);
            this.setPosition(this.specialLockX, this.specialLockY);
        }

        super.preUpdate(time, delta);

        if (this.specialLock) {
            this.setOrigin(0.5, 1);
            this.setPosition(this.specialLockX, this.specialLockY);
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
        const animation = this.character.animations[name];

        if (!animation || !this.scene.anims.exists(animationKey)) {
            return;
        }

        if (ignoreIfPlaying && this.currentAnimation === animationKey) {
            return;
        }

        this.currentAnimation = animationKey;
        this.currentAnimationName = name;
        // Cada folha tem altura de frame e base dos pés próprias.
        this.setOrigin(0.5, animation.originY ?? 1);
        this.setScale(this.baseScale);
        this.play(animationKey, true);

        if (this.body) {
            this.configureBody();
        }
    }

    playSpecialAnimation(name) {
        this.playAnimation(name, false);
    }

    // Animação de golpe que não deve ser interrompida pelo
    // updateVisual até terminar, mesmo após liberar o lutador.
    playAttackAnimation(name, durationMs) {
        this.attackAnimationUntil = this.scene.time.now + durationMs;
        this.playSpecialAnimation(name);
    }

    // flip: 'front' (mortal pra frente), 'back' (mortal pra
    // trás) ou null (pulo reto, frames de impulso/ar).
    startJump(flip = null) {
        this.jumping = true;
        this.jumpFlip = flip;
        this.jumpStartedAt = this.scene.time.now;
        this.jumpRecoveryUntil = 0;

        if (flip) {
            this.playAnimation(
                flip === 'front' ? 'jumpFront' : 'jumpBack',
                false
            );
        } else {
            this.showJumpFrame(0);
        }
    }

    showJumpFrame(frame) {
        if (this.currentAnimationName !== 'jump') {
            this.playAnimation('jump', false);
        }

        this.anims.pause();
        this.anims.setCurrentFrame(
            this.anims.currentAnim.frames[frame]
        );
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
        this.knockedOut = false;
        this.hurtUntil = 0;
        this.victorious = false;
        this.tauntUntil = 0;
        this.specialLock = false;
        this.airSpecialUsed = false;
        this.wasOnGround = false;
        this.jumping = false;
        this.airborne = false;
        this.jumpRecoveryUntil = 0;
        this.attackAnimationUntil = 0;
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

    // Trava o lutador na posição atual durante o Hadouken. No chão,
    // a posição travada é os pés no palco; no ar, ele para no ar
    // exatamente onde acionou o golpe, sem cair nem avançar.
    beginSpecialLock(grounded) {
        this.specialLock = true;
        this.specialLockX = this.x;
        this.specialLockY = grounded ? this.groundY : this.y;
        this.body.setAllowGravity(false);
        this.body.moves = false;
        this.body.enable = false;
        this.setOrigin(0.5, 1);
        this.setScale(this.specialScale);
        this.setPosition(this.specialLockX, this.specialLockY);
        this.body.updateFromGameObject();
        this.body.setVelocity(0, 0);
    }

    endSpecialLock(grounded) {
        if (!this.specialLock) {
            return;
        }

        this.specialLock = false;
        this.body.setAllowGravity(true);
        this.body.moves = true;
        this.body.enable = true;
        this.setScale(this.baseScale);
        this.setPosition(
            this.specialLockX,
            grounded ? this.groundY : this.specialLockY
        );
        // No ar, volta a cair a partir do repouso.
        this.body.setVelocity(0, 0);
        this.body.updateFromGameObject();
    }

    updateVisual() {
        if (!this.active) {
            return;
        }

        this.setFlipX(this.direction === -1);

        if (this.specialLock) {
            this.setPosition(this.specialLockX, this.specialLockY);
        }

        // Nocauteado: queda até ficar deitado no palco.
        if (this.knockedOut) {
            this.playAnimation('ko');
            return;
        }

        // Reação ao apanhar (em pé ou abaixado).
        if (this.scene.time.now < this.hurtUntil) {
            this.playAnimation(
                this.hurtCrouching ? 'hurtDown' : 'hurt'
            );
            return;
        }

        // Pose de vitória ao ganhar o round/luta.
        if (this.victorious) {
            this.playAnimation('victory');
            return;
        }

        // Entrada no início do round e provocação (taunt).
        if (this.scene.time.now < this.tauntUntil) {
            this.playAnimation('taunt');
            return;
        }

        if (
            this.isAttacking ||
            this.scene.time.now < this.attackAnimationUntil
        ) {
            return;
        }

        // Mortal pra frente/trás tem prioridade visual sobre a
        // defesa no ar (segurar pra trás no salto pra trás).
        if (
            (this.airborne || !this.isOnGround) &&
            this.jumping &&
            this.jumpFlip
        ) {
            this.playAnimation(
                this.jumpFlip === 'front' ? 'jumpFront' : 'jumpBack'
            );
            return;
        }

        // Defesa com a guitarra como escudo: em pé, abaixado
        // ou no ar durante o pulo.
        if (this.isBlocking) {
            if (this.airborne || !this.isOnGround) {
                this.playAnimation('blockAir');
            } else if (this.isCrouching) {
                this.playAnimation('blockDown');
            } else {
                this.playAnimation('block');
            }
            return;
        }

        const now = this.scene.time.now;

        const moving = Math.abs(this.body.velocity.x) > 15;

        // Recuperação do pouso (frame 0) tem prioridade sobre o
        // idle, para não piscar entre poses ao aterrizar. É
        // cancelada ao andar, agachar ou atacar.
        if (
            now < this.jumpRecoveryUntil &&
            !moving &&
            !this.isCrouching
        ) {
            this.showJumpFrame(0);
            return;
        }

        if (this.airborne || !this.isOnGround) {
            // Salto pra frente/trás é com mortal: a animação do
            // giro roda uma vez durante o voo.
            if (this.jumping && this.jumpFlip) {
                this.playAnimation(
                    this.jumpFlip === 'front'
                        ? 'jumpFront'
                        : 'jumpBack'
                );
                return;
            }

            // Frame 0 do impulso por tempo perceptível, depois o
            // frame 1 no ar.
            const impulse = this.jumping && now - this.jumpStartedAt < 240;
            this.showJumpFrame(impulse ? 0 : 1);
            return;
        }

        if (this.isCrouching) {
            this.playAnimation('down');
            return;
        }

        if (moving) {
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

        if (this.specialLock) {
            this.body.setVelocity(0, 0);
            return this.health <= 0;
        }

        const heavyHit = this.hitStreak >= 4 && !this.isBlocking;

        if (!this.isBlocking && this.health > 0) {
            this.hurtUntil = time + (heavyHit ? 550 : 340);
            this.hurtCrouching = this.isCrouching;
            this.isAttacking = false;
            this.attackAnimationUntil = 0;
            this.playAnimation(
                this.hurtCrouching ? 'hurtDown' : 'hurt',
                false
            );
        }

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
        super.destroy(fromScene);
    }
}
