const Phaser = globalThis.Phaser;

export class CombatSystem {
    constructor(scene, projectileGroup, onDamage) {
        this.scene = scene;
        this.projectiles = projectileGroup;
        this.onDamage = onDamage;
    }

    // Todos os especiais podem ser acionados no ar, mas só um por salto:
    // sem isso, repetir Shoryuken/Tatsumaki no ar faria o lutador voar.
    // Um especial lançado do chão que ergue o lutador também conta como
    // o especial daquele salto. Retorna false se já foi usado no ar.
    consumeAirSpecial(attacker, leavesGround = false) {
        if (!attacker.isOnGround) {
            if (attacker.airSpecialUsed) {
                return false;
            }

            attacker.airSpecialUsed = true;
            return true;
        }

        if (leavesGround) {
            attacker.airSpecialUsed = true;
        }

        return true;
    }

    handlePunch(attacker, target, commands, time) {
        if (commands.hasLatestSequence(['FORWARD', 'DOWN', 'FORWARD'], time, 900)) {
            commands.clear();
            this.shoryuken(attacker, target);
        } else if (
            commands.hasLatestSequence(['DOWN', 'FORWARD'], time, 700) &&
            attacker.canUseSpecial
        ) {
            commands.clear();
            this.hadouken(attacker);
        } else {
            this.basicAttack(
                attacker,
                target,
                attacker.isCrouching ? 'punchDown' : 'punch'
            );
        }
    }

    handleKick(attacker, target, commands, time) {
        if (commands.hasLatestSequence(['DOWN', 'BACK'], time, 700)) {
            commands.clear();
            this.tatsumaki(attacker, target);
        } else {
            this.basicAttack(
                attacker,
                target,
                attacker.isCrouching ? 'kickDown' : 'kick'
            );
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

            // Soco é golpe alto: passa por cima de quem está agachado.
            if (hitbox.avoidCrouching && target.isCrouching) {
                return;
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

        const isKick = type === 'kick' || type === 'kickDown';
        const isCrouchingAttack =
            type === 'punchDown' || type === 'kickDown';
        const damage =
            type === 'kickDown' ? 12 :
            type === 'punchDown' ? 8 :
            isKick ? 14 : 9;
        // Duração casada com as animações: soco 3 frames, chute 4,
        // agachados 3 frames (a rasteira um pouco mais lenta).
        const duration =
            type === 'kickDown' ? 300 :
            type === 'punchDown' ? 220 :
            isKick ? 320 : 200;
        const color = isKick ? 0xff9f43 : 0xf1c40f;
        const xOffset =
            type === 'kickDown' ? 72 :
            type === 'punchDown' ? 58 :
            isKick ? 65 : 48;
        // O chute tinha yOffset +15: a hitbox ficava abaixo dos pés do
        // oponente (que terminam em attacker.y) e nunca acertava nada.
        // -45 coloca o chute na altura da perna do alvo. O soco é alto
        // (-105, na altura do tronco/cabeça) e passa sobre o agachado.
        // Os golpes agachados são baixos e acertam quem agacha.
        const yOffset =
            type === 'kickDown' ? -18 :
            type === 'punchDown' ? -55 :
            isKick ? -45 : -105;
        const width =
            type === 'kickDown' ? 70 :
            type === 'punchDown' ? 56 :
            isKick ? 62 : 48;
        const height = isCrouchingAttack ? 24 : isKick ? 20 : 36;

        // Sem deslizar para frente no soco/chute: no chão o lutador
        // fica plantado durante o golpe; no ar, mantém o impulso.
        if (attacker.isOnGround) {
            attacker.body.setVelocityX(0);
        }

        const hitbox = this.createTemporaryHitbox(
            attacker,
            target,
            attacker.x + xOffset * attacker.direction,
            attacker.y + yOffset,
            width,
            height,
            color,
            1,
            // A hitbox acompanha o lutador (avanço no chão, salto no ar).
            currentHitbox => {
                currentHitbox.setPosition(
                    attacker.x + xOffset * attacker.direction,
                    attacker.y + yOffset
                );
            }
        );

        hitbox.damage = damage;
        hitbox.avoidCrouching = type === 'punch';

        this.scene.sound.play(isKick ? 'kick-move' : 'punch-move', {
            volume: 0.85
        });

        attacker.playAttackAnimation(type, duration);

        this.scene.time.delayedCall(duration, () => {
            hitbox.destroyWithEvent();
            attacker.isAttacking = false;
        });
    }

    hadouken(attacker) {
        if (!attacker.canUseSpecial || attacker.isAttacking) {
            return;
        }

        // No chão, trava o lutador no lugar durante o golpe. No ar,
        // ele para no ar onde acionou o golpe até o lançamento,
        // respeitando o limite de um especial por salto.
        const grounded = attacker.isGroundedForSpecial;

        if (!grounded && !this.consumeAirSpecial(attacker)) {
            return;
        }

        attacker.canUseSpecial = false;
        attacker.isAttacking = true;
        attacker.isCrouching = false;

        attacker.beginSpecialLock(grounded);
        this.scene.sound.play('magic-move', { volume: 0.75 });

        const animationKey = `${attacker.character.id}-hadouken`;
        const animationData = attacker.character.animations.hadouken;

        // O projétil sai no penúltimo frame da animação (a mão já
        // estendida, com fogo), e o último frame vira o follow-through.
        const launchFrame = animationData.end - 1;

        let projectile = null;
        let launched = false;
        let finished = false;

        const launchProjectile = () => {
            if (launched || !attacker.active) {
                return;
            }

            launched = true;

            projectile = this.projectiles.create(
                attacker.x + 40 * attacker.direction,
                // Altura da mão estendida no penúltimo frame: a chama
                // na mão fica ~140px acima dos pés (antes eram 97px e
                // o projétil saía abaixo da mão).
                attacker.y - 140,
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

            this.scene.time.delayedCall(2500, () => {
                if (projectile && projectile.active) {
                    projectile.destroy();
                }
            });
        };

        const finish = () => {
            if (finished) {
                return;
            }

            finished = true;
            attacker.off('animationupdate', onAnimationUpdate);
            attacker.off('animationcomplete', onAnimationComplete);

            attacker.endSpecialLock(grounded);
            attacker.isAttacking = false;
        };

        const onAnimationUpdate = (animation, frame) => {
            if (animation.key !== animationKey) {
                return;
            }

            if (frame.textureFrame >= launchFrame) {
                launchProjectile();
            }
        };

        const onAnimationComplete = animation => {
            if (animation.key !== animationKey) {
                return;
            }

            // Segurança: se o evento do penúltimo frame não vier,
            // lança ao completar, como era antes.
            launchProjectile();
            finish();
        };

        attacker.on('animationupdate', onAnimationUpdate);
        attacker.on('animationcomplete', onAnimationComplete);
        attacker.playSpecialAnimation('hadouken');

        // Fallback para não deixar o lutador preso caso o evento da animação
        // seja interrompido pelo navegador ou por uma troca de cena.
        this.scene.time.delayedCall(1800, () => {
            if (attacker.active && attacker.isAttacking && !finished) {
                launchProjectile();
                finish();
            }
        });

        this.scene.time.delayedCall(1200, () => {
            attacker.canUseSpecial = true;
        });
    }

    shoryuken(attacker, target) {
        // Pode ser acionado no ar (um especial por salto).
        if (attacker.isAttacking) return;
        if (!this.consumeAirSpecial(attacker, true)) return;

        attacker.isAttacking = true;
        attacker.isCrouching = false;
        attacker.body.setVelocityY(-560);
        attacker.body.setVelocityX(140 * attacker.direction);
        // 8 frames a 12fps: a animação continua depois da hitbox,
        // enquanto o lutador ainda sobe e cai.
        attacker.playAttackAnimation('shoryuken', 680);
        this.scene.sound.play('power-move', { volume: 0.85 });

        const hitbox = this.createTemporaryHitbox(
            attacker,
            target,
            attacker.x + 32 * attacker.direction,
            attacker.y - 10,
            40,
            95,
            0xff4757,
            0.9,
            // A hitbox sobe junto com o lutador.
            currentHitbox => {
                currentHitbox.setPosition(
                    attacker.x + 32 * attacker.direction,
                    attacker.y - 10
                );
            }
        );

        hitbox.damage = 22;

        this.scene.time.delayedCall(320, () => {
            hitbox.destroyWithEvent();
            attacker.isAttacking = false;
        });
    }

    tatsumaki(attacker, target) {
        // Pode ser acionado no ar (um especial por salto).
        if (attacker.isAttacking) return;
        if (!this.consumeAirSpecial(attacker, true)) return;

        attacker.isAttacking = true;
        attacker.isCrouching = false;
        attacker.attackAnimationUntil = this.scene.time.now + 850;
        attacker.playAnimation('tatsumaki', false);
        this.scene.sound.play('power-move', { volume: 0.85 });
        attacker.body.setVelocityY(-320);
        attacker.body.setVelocityX(440 * attacker.direction);

        const hitbox = this.createTemporaryHitbox(
            attacker,
            target,
            attacker.x,
            attacker.y - 120,
            140,
            60,
            0x9b59b6,
            0.85,
            currentHitbox => {
                currentHitbox.setPosition(
                    attacker.x,
                    attacker.y - 120
                );
            }
        );

        hitbox.damage = 18;
        // Golpe alto: passa por cima de quem está agachado.
        hitbox.avoidCrouching = true;

        this.scene.time.delayedCall(850, () => {
            hitbox.destroyWithEvent();
            attacker.body.setVelocityX(0);
            attacker.isAttacking = false;
        });
    }
}
