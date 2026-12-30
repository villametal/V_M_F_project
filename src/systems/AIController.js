export class AIController {
    constructor(scene, fighter) {
        this.scene = scene;
        this.fighter = fighter;
        this.nextDecisionAt = 0;
        this.currentAction = 'idle';
    }

    update(time, opponent, combatSystem) {
        const fighter = this.fighter;
        const distance = Math.abs(opponent.x - fighter.x);

        fighter.isBlocking = false;
        fighter.isCrouching = false;

        this.tryAvoidProjectile(opponent);

        if (time >= this.nextDecisionAt) {
            this.chooseAction(
                time,
                distance,
                opponent,
                combatSystem
            );
        }

        this.applyMovement();
    }

    chooseAction(time, distance, opponent, combatSystem) {
        this.nextDecisionAt = time + 240;
        const random = Math.random();

        if (distance > 320) {
            this.chooseLongRangeAction(
                random,
                opponent,
                combatSystem
            );
            return;
        }

        if (distance > 105) {
            this.currentAction = random < 0.75
                ? 'advance'
                : 'retreat';
            return;
        }

        this.chooseCloseRangeAction(
            random,
            opponent,
            combatSystem
        );
    }

    chooseLongRangeAction(random, opponent, combatSystem) {
        const fighter = this.fighter;

        if (fighter.canUseSpecial && random < 0.35) {
            combatSystem.hadouken(fighter);
            this.currentAction = 'idle';
        } else if (!fighter.isAttacking && random < 0.55) {
            combatSystem.tatsumaki(fighter, opponent);
            this.currentAction = 'idle';
        } else {
            this.currentAction = 'advance';
        }
    }

    chooseCloseRangeAction(random, opponent, combatSystem) {
        const fighter = this.fighter;

        if (
            !opponent.isOnGround &&
            !fighter.isAttacking &&
            fighter.isOnGround &&
            random < 0.45
        ) {
            combatSystem.shoryuken(fighter, opponent);
            this.currentAction = 'idle';
        } else if (opponent.isAttacking && random < 0.6) {
            this.currentAction = 'retreat';
        } else if (!fighter.isAttacking && random < 0.45) {
            combatSystem.basicAttack(fighter, opponent, 'punch');
            this.currentAction = 'idle';
        } else if (!fighter.isAttacking && random < 0.8) {
            combatSystem.basicAttack(fighter, opponent, 'kick');
            this.currentAction = 'idle';
        } else {
            this.currentAction = 'retreat';
        }
    }

    applyMovement() {
        const fighter = this.fighter;

        if (fighter.isAttacking) {
            return;
        }

        if (fighter.isCrouching) {
            fighter.body.setVelocityX(0);
            return;
        }

        if (this.currentAction === 'advance') {
            fighter.body.setVelocityX(200 * fighter.direction);
        } else if (this.currentAction === 'retreat') {
            fighter.body.setVelocityX(-180 * fighter.direction);
            fighter.isBlocking = fighter.isOnGround;
        } else {
            fighter.body.setVelocityX(0);
        }
    }

    tryAvoidProjectile(opponent) {
        const projectiles = this.scene.projectiles;

        projectiles.getChildren().forEach(projectile => {
            const belongsToOpponent = projectile.owner === opponent;
            const isNear = Math.abs(projectile.x - this.fighter.x) < 170;

            if (
                belongsToOpponent &&
                isNear &&
                this.fighter.isOnGround
            ) {
                if (Math.random() < 0.5) {
                    this.fighter.body.setVelocityY(-520);
                } else {
                    this.fighter.isCrouching = true;
                }
            }
        });
    }
}
