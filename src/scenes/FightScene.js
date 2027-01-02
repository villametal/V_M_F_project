import { Fighter } from '../entities/Fighter.js?v=hadouken-ground-fix-4';
import { InputController } from '../systems/InputController.js';
import { AIController } from '../systems/AIController.js';
import { CombatSystem } from '../systems/CombatSystem.js?v=hadouken-ground-fix-4';
import { FightHUD } from '../ui/FightHUD.js';
import { CHARACTERS, PROJECTILE } from '../data/characters.js';

const Phaser = globalThis.Phaser;
// Y dos pés do lutador (origem do sprite é 0.5, 1) e topo do piso.
// Antes era 300, mas com o corpo físico centrado no sprite os pés
// repousavam em ~374,8; travar o Hadouken em 300 erguia o lutador.
// Agora o corpo é alinhado à base do sprite (ver Fighter.configureBody)
// e 375 é a posição real de repouso no palco.
const GROUND_Y = 375;
const FLOOR_Y = GROUND_Y + 30;
const BACKGROUND_Y = 220;

export class FightScene extends Phaser.Scene {
    constructor() {
        super('FightScene');
    }

    init(data) {
        this.playerCharacter = data?.playerCharacter ||
            this.playerCharacter ||
            CHARACTERS[0];

        const availableOpponents = CHARACTERS.filter(
    character => character.animations?.idle?.texture && character.animations?.idle?.asset
);

        this.opponentCharacter = data?.opponentCharacter ||
        availableOpponents[
            Math.floor(Math.random() * availableOpponents.length)
        ] ||
        this.playerCharacter;
    }

    preload() {
        CHARACTERS.forEach(character => {
            Object.values(character.animations || {}).forEach(animation => {
                this.load.spritesheet(
                    animation.texture,
                    animation.asset,
                    {
                        frameWidth: animation.frameWidth,
                        frameHeight: animation.frameHeight
                    }
                );
            });
        });

        this.load.spritesheet(
            PROJECTILE.texture,
            PROJECTILE.asset,
            {
                frameWidth: PROJECTILE.frameWidth,
                frameHeight: PROJECTILE.frameHeight
            }
        );

        this.load.image(
            'fight-stage',
            'assets/backgrounds/auditorio.webp'
        );
    }

    createAnimations() {
        CHARACTERS.forEach(character => {
            Object.entries(character.animations || {}).forEach(
                ([name, animation]) => {
                    const animationKey = `${character.id}-${name}`;

                    if (this.anims.exists(animationKey)) {
                        return;
                    }

                    this.anims.create({
                        key: animationKey,
                        frames: this.anims.generateFrameNumbers(
                            animation.texture,
                            {
                                start: animation.start,
                                end: animation.end
                            }
                        ),
                        frameRate: animation.frameRate,
                        repeat: name === 'hadouken' ? 0 : -1
                    });
                }
            );
        });

        this.anims.create({
            key: 'hadouken-projectile-fly',
            frames: this.anims.generateFrameNumbers(
                PROJECTILE.texture,
                {
                    start: PROJECTILE.start,
                    end: PROJECTILE.end
                }
            ),
            frameRate: PROJECTILE.frameRate,
            repeat: -1
        });
    }

    create() {
        this.isCpuMode = true;
        this.matchOver = false;
        this.roundActive = false;
        this.roundNumber = 1;
        this.playerWins = 0;
        this.opponentWins = 0;
        this.timeRemaining = 99;

        this.createArena();
        this.createAnimations();
        this.createFighters();
        this.createProjectiles();
        this.createCombat();
        this.createHud();
        this.createControllers();
        this.createTimer();

        this.modeKey = this.input.keyboard.addKey('M');
        this.restartKey = this.input.keyboard.addKey('R');
        this.fullscreenKey = this.input.keyboard.addKey('P');

        this.events.on(
            'postupdate',
            this.lockGroundedSpecials,
            this
        );

        this.startRound();
    }

    lockGroundedSpecials() {
        [this.player, this.opponent].forEach(fighter => {
            if (!fighter || !fighter.active || !fighter.groundedSpecial) {
                return;
            }

            fighter.setPosition(fighter.x, GROUND_Y);
            fighter.setOrigin(0.5, 1);
            fighter.body.updateFromGameObject();
            fighter.body.enable = false;
            fighter.body.moves = false;
            fighter.body.setVelocity(0, 0);
        });
    }

    createArena() {
    const background = this.add.image(
        400,
        BACKGROUND_Y,
        'fight-stage'
    );

    const scaleX = 800 / background.width;
    const scaleY = 450 / background.height;
    const coverScale = Math.max(scaleX, scaleY);

    background
        .setScale(coverScale)
        .setDepth(-10);

    this.add
        .rectangle(
            400,
            225,
            800,
            450,
            0x000000,
            0.12
        )
        .setDepth(-9);

    this.floor = this.add.rectangle(
        400,
        FLOOR_Y,
        800,
        60,
        0x34495e,
        0
    );

    this.physics.add.existing(this.floor, true);
}
    createFighters() {
    this.player = new Fighter(
        this,
        200,
        GROUND_Y,
        this.playerCharacter,
        1
    );

    this.opponent = new Fighter(
        this,
        600,
        GROUND_Y,
        this.opponentCharacter,
        -1
    );

    this.physics.add.collider(this.player, this.floor);
    this.physics.add.collider(this.opponent, this.floor);
    this.physics.add.collider(this.player, this.opponent);
}

    createProjectiles() {
        this.projectiles = this.physics.add.group({
            allowGravity: false
        });
    }

    createCombat() {
        this.combat = new CombatSystem(
            this,
            this.projectiles,
            (target, damage, direction) => {
                this.applyDamage(target, damage, direction);
            }
        );
    }

    createHud() {
        this.hud = new FightHUD(this);
        this.hud.setScore(0, 0);
    }

    createControllers() {
        const playerKeys = this.input.keyboard.addKeys({
            left: 'A',
            right: 'D',
            jump: 'W',
            down: 'S',
            punch: 'F',
            kick: 'G'
        });

        const playerTwoKeys = this.input.keyboard.addKeys({
            left: 'LEFT',
            right: 'RIGHT',
            jump: 'UP',
            down: 'DOWN',
            punch: 'ENTER',
            kick: 'SHIFT'
        });

        this.playerController = new InputController(
            this,
            this.player,
            playerKeys
        );

        this.playerTwoController = new InputController(
            this,
            this.opponent,
            playerTwoKeys
        );

        this.cpuController = new AIController(
            this,
            this.opponent
        );
    }

    createTimer() {
        this.time.addEvent({
            delay: 1000,
            loop: true,
            callback: () => {
                if (!this.roundActive || this.matchOver) return;

                this.timeRemaining--;
                this.hud.setTime(this.timeRemaining);

                if (this.timeRemaining <= 0) {
                    this.endByTime();
                }
            }
        });
    }

    startRound() {
    this.roundActive = false;
    this.timeRemaining = 99;

    this.player.resetForRound(
        200,
        GROUND_Y,
        1
    );

    this.opponent.resetForRound(
        600,
        GROUND_Y,
        -1
    );

        this.projectiles.clear(true, true);
        this.hud.resetRound();
        this.hud.setRound(this.roundNumber);
        this.hud.setScore(this.playerWins, this.opponentWins);
        this.hud.showMessage(`Round ${this.roundNumber}`);

        this.time.delayedCall(900, () => {
            if (this.matchOver) return;
            this.hud.showMessage('Fight!');
        });

        this.time.delayedCall(1600, () => {
            if (this.matchOver) return;
            this.hud.clearMessage();
            this.roundActive = true;
        });
    }

    updateProjectiles() {
        const projectiles = this.projectiles.getChildren().slice();

        projectiles.forEach(projectile => {
            if (!projectile || !projectile.active) return;

            const hitsPlayer =
                projectile.owner !== this.player &&
                Phaser.Geom.Intersects.RectangleToRectangle(
                    projectile.getBounds(),
                    this.player.getBounds()
                );

            const hitsOpponent =
                projectile.owner !== this.opponent &&
                Phaser.Geom.Intersects.RectangleToRectangle(
                    projectile.getBounds(),
                    this.opponent.getBounds()
                );

            if (hitsPlayer) {
                this.handleProjectileHit(projectile, this.player);
            } else if (hitsOpponent) {
                this.handleProjectileHit(projectile, this.opponent);
            }
        });
    }

    handleProjectileHit(projectile, target) {
        if (
            !projectile ||
            !projectile.active ||
            !target ||
            !target.active ||
            projectile.owner === target ||
            projectile.hasHit
        ) {
            return;
        }

        projectile.hasHit = true;
        const direction = projectile.direction;

        if (projectile.body) {
            projectile.body.enable = false;
            projectile.body.setVelocity(0, 0);
        }

        projectile.destroy();
        this.applyDamage(target, 15, direction);
    }

    update(time) {
        if (Phaser.Input.Keyboard.JustDown(this.fullscreenKey)) {
            if (this.scale.isFullscreen) {
                this.scale.stopFullscreen();
            } else {
                this.scale.startFullscreen();
            }
        }

        if (Phaser.Input.Keyboard.JustDown(this.modeKey)) {
            this.isCpuMode = !this.isCpuMode;
            this.hud.setMode(this.isCpuMode);
            this.opponent.isBlocking = false;
            this.opponent.isCrouching = false;
            this.opponent.body.setVelocityX(0);
        }

        if (
            this.matchOver &&
            Phaser.Input.Keyboard.JustDown(this.restartKey)
        ) {
            this.scene.restart();
            return;
        }

        if (!this.roundActive || this.matchOver) {
            return;
        }

        this.updateProjectiles();

        this.player.direction =
            this.player.x < this.opponent.x ? 1 : -1;

        this.opponent.direction =
            this.opponent.x < this.player.x ? 1 : -1;

        this.playerController.update(
            time,
            this.opponent,
            this.combat
        );

        if (this.isCpuMode) {
            this.cpuController.update(
                time,
                this.player,
                this.combat
            );
        } else {
            this.playerTwoController.update(
                time,
                this.player,
                this.combat
            );
        }

        this.player.updateVisual();
        this.opponent.updateVisual();
    }

    applyDamage(target, damage, direction) {
        if (!this.roundActive || this.matchOver) return;

        target.receiveDamage(
            damage,
            direction,
            this.time.now
        );

        this.cameras.main.shake(
            target.isBlocking ? 40 : 100,
            target.isBlocking ? 0.004 : 0.01
        );

        this.hud.updateHealth(
            this.player.health,
            this.opponent.health
        );

        if (target.health <= 0) {
            this.endByKnockout(target);
        }
    }

    endByKnockout(defeated) {
        const winner = defeated === this.player
            ? this.opponent
            : this.player;

        defeated.body.setVelocity(
            -240 * defeated.direction,
            -300
        );

        this.finishRound(winner);
    }

    endByTime() {
        if (this.player.health === this.opponent.health) {
            this.finishRound(null);
        } else if (this.player.health > this.opponent.health) {
            this.finishRound(this.player);
        } else {
            this.finishRound(this.opponent);
        }
    }

    finishRound(winner) {
        if (!this.roundActive) return;

        this.roundActive = false;

        if (winner === this.player) {
            this.playerWins++;
        } else if (winner === this.opponent) {
            this.opponentWins++;
        }

        this.hud.setScore(this.playerWins, this.opponentWins);

        if (winner === null) {
            this.hud.showMessage('EMPATE!');
        } else if (winner === this.player) {
            this.hud.showMessage('JOGADOR 1 VENCEU O ROUND!');
        } else {
            this.hud.showMessage(
                this.isCpuMode
                    ? 'CPU VENCEU O ROUND!'
                    : 'JOGADOR 2 VENCEU O ROUND!'
            );
        }

        const matchWinner =
            this.playerWins >= 2 ? this.player :
            this.opponentWins >= 2 ? this.opponent :
            null;

        if (matchWinner) {
            this.matchOver = true;

            const message = matchWinner === this.player
                ? 'JOGADOR 1 VENCEU A LUTA!'
                : this.isCpuMode
                    ? 'CPU VENCEU A LUTA!'
                    : 'JOGADOR 2 VENCEU A LUTA!';

            this.time.delayedCall(1200, () => {
                this.hud.showMessage(`${message}\nMelhor de 3\n(Aperte R)`);
            });
            return;
        }

        this.roundNumber++;
        this.time.delayedCall(1800, () => {
            this.startRound();
        });
    }
}
