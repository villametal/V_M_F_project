export class AIController {
    constructor(scene, fighter) {
        this.scene = scene;
        this.fighter = fighter;
        this.nextDecisionAt = 0;
        this.currentAction = 'wait';
        this.airAttackDone = true;
    }

    update(time, opponent, combatSystem) {
        const fighter = this.fighter;

        // Durante o Hadouken (no chão ou parado no ar), nenhuma decisão da IA pode
        // alterar a posição do lutador.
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

        const distance = Math.abs(opponent.x - fighter.x);

        fighter.isBlocking = false;
        fighter.isCrouching = false;

        // No ar: mantém o impulso do salto e, se pulou para cima do
        // oponente, encaixa um golpe básico na descida.
        if (!fighter.isOnGround) {
            this.maybeAirAttack(distance, opponent, combatSystem);
            return;
        }

        if (fighter.isAttacking) {
            return;
        }

        // Reação a projétil vindo na direção dela.
        if (this.tryAvoidProjectile(time, opponent)) {
            this.applyMovement();
            return;
        }

        if (time >= this.nextDecisionAt) {
            this.chooseAction(time, distance, opponent, combatSystem);
        }

        this.applyMovement();
    }

    // A IA não avança sem parar: ela joga pelo espaçamento (footsies).
    // Cada decisão dura um tempo e depois ela reavalia a distância,
    // alternando avançar, recuar, esperar/bloquear, pular e atacar.
    // Depois de atacar, recua ou espera em vez de ficar colada.
    chooseAction(time, distance, opponent, combatSystem) {
        const fighter = this.fighter;
        const random = Math.random();

        // Anti-aéreo: oponente no ar e perto.
        if (!opponent.isOnGround && distance < 175 && random < 0.55) {
            combatSystem.shoryuken(fighter, opponent);
            this.setAction(time, 'wait', 950);
            return;
        }

        // Oponente atacando de perto: defende ou sai do alcance.
        if (opponent.isAttacking && distance < 195) {
            if (random < 0.45) {
                this.setAction(time, 'block', this.between(400, 600));
            } else if (random < 0.80) {
                this.setAction(time, 'retreat', this.between(350, 550));
            } else {
                this.attackAndReset(time, opponent, combatSystem);
            }
            return;
        }

        if (distance > 340) {
            // Longe: mistura projétil, aproximação e espera.
            this.pick(time, opponent, combatSystem, [
                ['hadouken', 0.30],
                ['advance', 0.40],
                ['jumpIn', 0.12],
                ['tatsumaki', 0.08],
                ['wait', 0.10]
            ]);
        } else if (distance > 210) {
            this.pick(time, opponent, combatSystem, [
                ['advance', 0.40],
                ['hadouken', 0.18],
                ['jumpIn', 0.15],
                ['retreat', 0.10],
                ['block', 0.17]
            ]);
        } else if (distance > 130) {
            // Distância de footsies: entra e sai do alcance.
            this.pick(time, opponent, combatSystem, [
                ['advance', 0.28],
                ['retreat', 0.20],
                ['block', 0.17],
                ['kick', 0.20],
                ['jumpIn', 0.15]
            ]);
        } else if (distance > 95) {
            this.pick(time, opponent, combatSystem, [
                ['punch', 0.28],
                ['kick', 0.28],
                ['retreat', 0.16],
                ['block', 0.13],
                ['wait', 0.15]
            ]);
        } else {
            // Colada demais: prioriza sair e recuperar o espaçamento.
            this.pick(time, opponent, combatSystem, [
                ['retreat', 0.35],
                ['punch', 0.22],
                ['kick', 0.18],
                ['block', 0.15],
                ['jumpBack', 0.10]
            ]);
        }
    }

    // Escolhe uma ação pela tabela de pesos [ação, probabilidade].
    pick(time, opponent, combatSystem, options) {
        const fighter = this.fighter;
        let roll = Math.random();

        for (const [action, weight] of options) {
            roll -= weight;

            if (roll > 0) {
                continue;
            }

            switch (action) {
                case 'hadouken':
                    if (fighter.canUseSpecial) {
                        combatSystem.hadouken(fighter);
                        this.setAction(time, 'wait', 950);
                    } else {
                        this.setAction(time, 'advance', this.between(350, 600));
                    }
                    return;
                case 'tatsumaki':
                    combatSystem.tatsumaki(fighter, opponent);
                    this.setAction(time, 'wait', 1000);
                    return;
                case 'punch':
                case 'kick':
                    combatSystem.basicAttack(fighter, opponent, action);
                    this.resetAfterAttack(time);
                    return;
                case 'jumpIn':
                case 'jumpBack':
                    this.jump(time, action);
                    return;
                case 'advance':
                    this.setAction(time, 'advance', this.between(400, 700));
                    return;
                case 'retreat':
                    this.setAction(time, 'retreat', this.between(300, 500));
                    return;
                case 'block':
                    this.setAction(time, 'block', this.between(350, 600));
                    return;
                default:
                    this.setAction(time, 'wait', this.between(350, 700));
                    return;
            }
        }

        this.setAction(time, 'wait', this.between(350, 700));
    }

    attackAndReset(time, opponent, combatSystem) {
        const type = Math.random() < 0.5 ? 'punch' : 'kick';
        combatSystem.basicAttack(this.fighter, opponent, type);
        this.resetAfterAttack(time);
    }

    // Depois de bater, sai do alcance ou espera — nada de ficar colada
    // avançando para cima do oponente sem parar.
    resetAfterAttack(time) {
        if (Math.random() < 0.55) {
            this.setAction(time, 'retreat', this.between(450, 650));
        } else {
            this.setAction(time, 'wait', this.between(400, 600));
        }
    }

    jump(time, action) {
        const fighter = this.fighter;

        if (action === 'jumpBack' && this.atBackEdge()) {
            this.setAction(time, 'wait', this.between(350, 600));
            return;
        }

        this.airAttackDone = action !== 'jumpIn';
        fighter.startJump(action === 'jumpIn' ? 'front' : 'back');
        fighter.body.setVelocityY(-520);
        fighter.body.setVelocityX(
            (action === 'jumpIn' ? 235 : -210) * fighter.direction
        );
        this.setAction(time, action, 1100);
    }

    maybeAirAttack(distance, opponent, combatSystem) {
        const fighter = this.fighter;

        if (
            this.airAttackDone ||
            fighter.isAttacking ||
            this.currentAction !== 'jumpIn' ||
            distance > 150 ||
            fighter.body.velocity.y < -120
        ) {
            return;
        }

        this.airAttackDone = true;
        const type = Math.random() < 0.5 ? 'punch' : 'kick';
        combatSystem.basicAttack(fighter, opponent, type);
    }

    // Pula, bloqueia ou recua quando um projétil vem na direção dela.
    // Reage uma vez por projétil, para não ficar pulando sem parar.
    tryAvoidProjectile(time, opponent) {
        const fighter = this.fighter;
        const projectiles = this.scene.projectiles?.getChildren() || [];

        const incoming = projectiles.find(projectile =>
            projectile.active &&
            projectile.owner === opponent &&
            !projectile.aiReacted &&
            Math.sign(fighter.x - projectile.x) === projectile.direction &&
            Math.abs(fighter.x - projectile.x) > 85 &&
            Math.abs(fighter.x - projectile.x) < 235 &&
            Math.abs(projectile.y - (fighter.y - 90)) < 75
        );

        if (!incoming) {
            return false;
        }

        incoming.aiReacted = true;
        const random = Math.random();

        if (random < 0.45) {
            this.airAttackDone = true;
            fighter.startJump('back');
            fighter.body.setVelocityY(-520);
            fighter.body.setVelocityX(-60 * fighter.direction);
            this.setAction(time, 'jumpBack', 1100);
        } else if (random < 0.82) {
            this.setAction(time, 'block', this.between(500, 750));
        } else {
            this.setAction(time, 'retreat', this.between(400, 600));
        }

        return true;
    }

    setAction(time, action, duration) {
        // Não recua para fora do palco: encostada na borda, espera.
        if (
            (action === 'retreat' || action === 'jumpBack') &&
            this.atBackEdge()
        ) {
            action = 'wait';
        }

        this.currentAction = action;
        this.nextDecisionAt = time + duration;
    }

    atBackEdge() {
        const fighter = this.fighter;
        // Extremidades do palco estendido (mundo de 1600px de largura).
        return (
            (fighter.direction === 1 && fighter.x < 210) ||
            (fighter.direction === -1 && fighter.x > 1390)
        );
    }

    between(min, max) {
        return min + Math.random() * (max - min);
    }

    applyMovement() {
        const fighter = this.fighter;

        if (fighter.isAttacking || !fighter.isOnGround) {
            return;
        }

        switch (this.currentAction) {
            case 'advance':
                fighter.body.setVelocityX(185 * fighter.direction);
                break;
            case 'retreat':
                fighter.body.setVelocityX(-175 * fighter.direction);
                break;
            case 'block':
                fighter.body.setVelocityX(0);
                fighter.isBlocking = true;
                break;
            default:
                fighter.body.setVelocityX(0);
                break;
        }
    }
}
