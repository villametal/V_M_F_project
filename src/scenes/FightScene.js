import { Fighter } from '../entities/Fighter.js?v=villa-metal-30';
import { InputController } from '../systems/InputController.js?v=villa-metal-30';
import { AIController } from '../systems/AIController.js?v=villa-metal-30';
import { CombatSystem } from '../systems/CombatSystem.js?v=villa-metal-30';
import { FightHUD } from '../ui/FightHUD.js?v=villa-metal-30';
import { CHARACTERS, PROJECTILE } from '../data/characters.js?v=villa-metal-30';

const Phaser = globalThis.Phaser;
// Y dos pés do lutador (origem do sprite é 0.5, 1) e topo do piso.
// Antes era 300, mas com o corpo físico centrado no sprite os pés
// repousavam em ~374,8; travar o Hadouken em 300 erguia o lutador.
// Agora o corpo é alinhado à base do sprite (ver Fighter.configureBody)
// e 375 é a posição real de repouso no palco.
const GROUND_Y = 375;
const FLOOR_Y = GROUND_Y + 30;

// Palco estendido: o mundo tem o dobro da largura da tela (800x450).
// A câmera mantém a mesma distância e acompanha o ponto médio entre
// os lutadores, sem passar das extremidades do palco.
const VIEW_WIDTH = 800;
const WORLD_WIDTH = 1600;
const WORLD_CENTER_X = WORLD_WIDTH / 2;
// Limites onde ainda existe chão de palco na imagem do cenário
// (piso de ~75 a ~1530 no mundo), já descontando meia largura dos
// pés do lutador (~53px), para ele não sair para fora do palco.
const STAGE_MIN_X = 240;
const STAGE_MAX_X = 1360;
// Distância máxima entre os lutadores para os dois caberem na tela.
// Distância máxima padrão (800px de tela); telas mais largas
// enxergam mais palco e permitem afastar mais (ver layout).
// Distância mínima: os pés da frente dos dois se encostam
// (~53px de cada centro) e eles não se atravessam.
const MIN_FIGHTER_DISTANCE = 104;
const PLAYER_START_X = WORLD_CENTER_X - 200;
const OPPONENT_START_X = WORLD_CENTER_X + 200;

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
            'assets/backgrounds/auditorio-show.webp'
        );

        // Público em spritesheet transparente, fatiado em 20 trechos
        // para animar em onda ao longo de todo o palco. (GIF animado
        // não funciona como textura no Phaser: só o 1º frame aparece.)
        this.load.spritesheet(
            'audience',
            'assets/backgrounds/publico-show-spritesheet.webp',
            { frameWidth: 220, frameHeight: 141 }
        );

        // Sons dos golpes e música da luta.
        this.load.audio('punch-move', 'assets/audio/punch-move.mp3');
        this.load.audio('kick-move', 'assets/audio/kick-move.mp3');
        this.load.audio('power-move', 'assets/audio/power-move.mp3');
        this.load.audio('magic-move', 'assets/audio/magic-move.mp3');
        this.load.audio('impact', 'assets/audio/impact.mp3');
        this.load.audio('fight-music', 'assets/audio/fight.mp3');
    }

    // Música da luta, em loop, substituindo a Intro do menu.
    playFightMusic() {
        const intro = this.sound.get('intro-music');

        if (intro?.isPlaying) {
            intro.stop();
        }

        const start = () => {
            let music = this.sound.get('fight-music');

            if (!music) {
                music = this.sound.add('fight-music', {
                    loop: true,
                    volume: 0.45
                });
            }

            music.setMute(Boolean(window.__musicMuted));

            if (!music.isPlaying) {
                music.play();
            }
        };

        if (this.sound.locked) {
            this.sound.once('unlocked', start);
        } else {
            start();
        }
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
                        repeat: animation.repeat ?? -1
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

        this.playFightMusic();

        this.physics.world.setBounds(0, 0, WORLD_WIDTH, 450);
        this.viewWidth = VIEW_WIDTH;
        this.viewHeight = 450;
        this.maxFighterDistance = 660;

        this.createArena();
        this.createAnimations();
        this.createFighters();
        this.createProjectiles();
        this.createCombat();
        this.createHud();
        this.createAudience();
        this.createControllers();
        this.createTimer();

        this.modeKey = this.input.keyboard.addKey('M');
        this.fullscreenKey = this.input.keyboard.addKey('P');

        this.events.on(
            'postupdate',
            this.lockSpecials,
            this
        );

        // Garante que o canvas preencha a janela ao entrar na cena.
        this.time.delayedCall(700, () => this.scale.refresh());

        this.startRound();
    }

    // Mantém o lutador travado durante o Hadouken: pés no palco se
    // acionou no chão, parado no ar se acionou durante o salto.
    lockSpecials() {
        [this.player, this.opponent].forEach(fighter => {
            if (!fighter || !fighter.active || !fighter.specialLock) {
                return;
            }

            fighter.setPosition(fighter.specialLockX, fighter.specialLockY);
            fighter.setOrigin(0.5, 1);
            fighter.body.updateFromGameObject();
            fighter.body.enable = false;
            fighter.body.moves = false;
            fighter.body.setVelocity(0, 0);
        });
    }

    createArena() {
    // Cenário panorâmico no estilo do lutador, com iluminação de show.
    // A imagem cobre todo o palco estendido (1600x450 no mundo).
    const background = this.add.image(
        WORLD_CENTER_X,
        225,
        'fight-stage'
    );

    background
        .setDisplaySize(WORLD_WIDTH, 450)
        .setDepth(-10);

    this.add
        .rectangle(
            WORLD_CENTER_X,
            225,
            WORLD_WIDTH,
            450,
            0x000000,
            0.06
        )
        .setDepth(-9);

    // Feixes animados: trapézios desenhados uma vez por cor
    // (redesenhar a cada frame com blend quebrava a escala da
    // tela no desktop). Cada feixe nasce no refletor (y=30) e
    // chega até o chão do palco (y=383), com poça de luz no piso.
    this.lightBeams = [];
    [160, 400, 640, 800, 960, 1200, 1440].forEach(fixtureX => {
        const beam = this.add.graphics({ x: fixtureX, y: 30 })
            .setDepth(-5);
        beam.fixtureX = fixtureX;
        beam.colorIndex = -1;
        this.lightBeams.push(beam);
    });
    this.updateLightBeams(0);

    this.floor = this.add.rectangle(
        WORLD_CENTER_X,
        FLOOR_Y,
        WORLD_WIDTH,
        60,
        0x34495e,
        0
    );

    this.physics.add.existing(this.floor, true);
}

    // Iluminação de show animada: feixes coloridos vindos do alto,
    // alternando de cor, com leve balanço e poças de luz no piso.
    updateLightBeams(time) {
        if (!this.lightBeams) {
            return;
        }

        const colors = [0xff2ea6, 0x00cfff, 0x8b3dff, 0xffa502, 0x00e5a0];

        this.lightBeams.forEach((beam, index) => {
            const colorIndex =
                (Math.floor(time / 750) + index) % colors.length;
            const sway = Math.sin(time / 850 + index * 1.7) * 55;
            const alpha = 0.1 +
                0.06 * (0.5 + 0.5 * Math.sin(time / 420 + index * 2.1));

            // Só redesenha quando a cor muda (a cada 750ms).
            if (beam.colorIndex !== colorIndex) {
                beam.colorIndex = colorIndex;
                beam.clear();
                beam.fillStyle(colors[colorIndex], 1);
                beam.fillPoints([
                    { x: -13, y: 0 },
                    { x: 13, y: 0 },
                    { x: 110, y: GROUND_Y - 22 },
                    { x: -110, y: GROUND_Y - 22 }
                ], true);
                beam.fillEllipse(0, GROUND_Y - 22, 230, 34);
            }

            beam.setAlpha(alpha);
            beam.setRotation(sway / 900);
        });
    }

    // Público em primeiro plano, espalhado de ponta a ponta do
    // palco (mundo de 1600px): são 20 fatias da imagem enviada por
    // Bru, lado a lado no mundo, então a câmera passa por elas ao
    // acompanhar a luta, em vez de o público ficar fixo na tela.
    // A metade direita é a imagem espelhada, para não repetir igual.
    createAudience() {
        this.audienceSlices = [];

        for (let i = 0; i < 20; i++) {
            const slice = this.add.image(i * 80 + 40, 450, 'audience', i)
                .setOrigin(0.5, 1)
                .setDisplaySize(110, 71)
                .setDepth(15);

            this.audienceSlices.push(slice);
        }
    }

    // Animação menos dura: uma onda de vibração atravessa o público
    // de ponta a ponta, cada fatia subindo e descendo com uma fase
    // um pouco diferente da vizinha, com leve balanço e respiração.
    updateAudience(time) {
        if (!this.audienceSlices) {
            return;
        }

        this.audienceSlices.forEach((slice, index) => {
            const phase = time / 300 - index * 0.45;
            const bob = Math.sin(phase) * 2.4 +
                Math.sin(time / 170 + index * 1.7) * 0.7;
            const sway = Math.sin(time / 520 - index * 0.3) * 1.6;

            slice.setPosition(index * 80 + 40 + sway, 450 + bob);
            slice.setDisplaySize(
                110,
                71 + Math.sin(phase + 0.7) * 1.8
            );
            slice.setRotation(Math.sin(time / 430 - index * 0.4) * 0.008);
        });
    }

    // Mantém os lutadores dentro do palco e a uma distância máxima
    // um do outro, para os dois sempre caberem na tela.
    clampFightersToStage() {
        const startX = new Map([
            [this.player, this.player.x],
            [this.opponent, this.opponent.x]
        ]);

        [this.player, this.opponent].forEach(fighter => {
            fighter.x = Phaser.Math.Clamp(
                fighter.x,
                STAGE_MIN_X,
                STAGE_MAX_X
            );
        });

        const left = this.player.x <= this.opponent.x
            ? this.player
            : this.opponent;
        const right = left === this.player
            ? this.opponent
            : this.player;
        const distance = right.x - left.x;

        // Não se atravessam: ao se aproximarem, param quando os pés
        // se encostam. No ar, um pode passar por cima do outro.
        const sameHeight = Math.abs(left.y - right.y) < 70;

        if (distance < MIN_FIGHTER_DISTANCE && sameHeight) {
            const overlap = MIN_FIGHTER_DISTANCE - distance;

            if (left.specialLock && !right.specialLock) {
                right.x += overlap;
            } else if (right.specialLock && !left.specialLock) {
                left.x -= overlap;
            } else if (!left.specialLock && !right.specialLock) {
                left.x -= overlap / 2;
                right.x += overlap / 2;
            }

            if (left.x < STAGE_MIN_X) {
                right.x += STAGE_MIN_X - left.x;
                left.x = STAGE_MIN_X;
            }

            if (right.x > STAGE_MAX_X) {
                left.x -= right.x - STAGE_MAX_X;
                right.x = STAGE_MAX_X;
            }
        }

        if (distance > this.maxFighterDistance) {
            const excess = distance - this.maxFighterDistance;

            if (left.specialLock && !right.specialLock) {
                right.x = left.x + this.maxFighterDistance;
            } else if (right.specialLock && !left.specialLock) {
                left.x = right.x - this.maxFighterDistance;
            } else if (!left.specialLock && !right.specialLock) {
                left.x += excess / 2;
                right.x -= excess / 2;
            }

            // Se um encostou na extremidade, o outro é quem se ajusta.
            if (left.x < STAGE_MIN_X) {
                right.x += STAGE_MIN_X - left.x;
                left.x = STAGE_MIN_X;
            }

            if (right.x > STAGE_MAX_X) {
                left.x -= right.x - STAGE_MAX_X;
                right.x = STAGE_MAX_X;
            }
        }

        // Só sincroniza o corpo de quem foi movido pelo clamp, e já
        // atualiza prevFrame para o postUpdate da física não aplicar
        // o deslocamento de novo (nem cancelar o movimento do frame).
        [this.player, this.opponent].forEach(fighter => {
            if (fighter.x !== startX.get(fighter)) {
                fighter.body.updateFromGameObject();
                fighter.body.prevFrame.x = fighter.body.position.x;
                fighter.body.prev.x = fighter.body.position.x;
                fighter.body.autoFrame.x = fighter.body.position.x;
            }
        });
    }

    // Câmera na mesma distância de sempre, acompanhando o ponto médio
    // entre os lutadores até as extremidades do palco.
    updateCamera() {
        if (!this.player || !this.opponent) {
            return;
        }

        const midpoint = (this.player.x + this.opponent.x) / 2;
        const targetScrollX = Phaser.Math.Clamp(
            midpoint - VIEW_WIDTH / 2,
            0,
            WORLD_WIDTH - VIEW_WIDTH
        );
        const camera = this.cameras.main;

        // Acompanha suave, mas acelera se os lutadores se deslocarem
        // rápido para uma extremidade, para nenhum sair da tela.
        const scrollDelta = targetScrollX - camera.scrollX;
        const followSpeed = Math.abs(scrollDelta) > 250 ? 0.2 : 0.1;
        camera.scrollX += scrollDelta * followSpeed;

        if (Math.abs(targetScrollX - camera.scrollX) < 0.5) {
            camera.scrollX = targetScrollX;
        }

        camera.scrollY = 0;
    }
    createFighters() {
    this.player = new Fighter(
        this,
        PLAYER_START_X,
        GROUND_Y,
        this.playerCharacter,
        1
    );

    this.opponent = new Fighter(
        this,
        OPPONENT_START_X,
        GROUND_Y,
        this.opponentCharacter,
        -1
    );

    this.physics.add.collider(this.player, this.floor);
    this.physics.add.collider(this.opponent, this.floor);
    // Sem collider entre os lutadores: quem impede de se
    // atravessarem é a distância mínima dos pés no
    // clampFightersToStage, que ainda deixa pular por cima.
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
        this.hud = new FightHUD(
            this,
            this.playerCharacter.name,
            this.opponentCharacter.name
        );
        this.hud.setScore(0, 0);
    }

    createControllers() {
        const playerKeys = this.input.keyboard.addKeys({
            left: 'A',
            right: 'D',
            jump: 'W',
            down: 'S',
            punch: 'F',
            kick: 'G',
            taunt: 'T'
        });

        const playerTwoKeys = this.input.keyboard.addKeys({
            left: 'LEFT',
            right: 'RIGHT',
            jump: 'UP',
            down: 'DOWN',
            punch: 'ENTER',
            kick: 'SHIFT',
            taunt: 'L'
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

    // A cada round os lutadores trocam de lado, como nos
    // jogos de luta clássicos: round ímpar P1 à esquerda,
    // round par P1 à direita, sempre um de frente para o outro.
    const playerOnLeft = this.roundNumber % 2 === 1;

    this.player.resetForRound(
        playerOnLeft ? PLAYER_START_X : OPPONENT_START_X,
        GROUND_Y,
        playerOnLeft ? 1 : -1
    );

    this.opponent.resetForRound(
        playerOnLeft ? OPPONENT_START_X : PLAYER_START_X,
        GROUND_Y,
        playerOnLeft ? -1 : 1
    );

    this.cameras.main.setScroll(WORLD_CENTER_X - VIEW_WIDTH / 2, 0);

        this.projectiles.clear(true, true);
        this.hud.resetRound();
        this.hud.setRound(this.roundNumber);
        this.hud.setScore(this.playerWins, this.opponentWins);
        this.hud.showMessage(`Round ${this.roundNumber}`);

        // Entrada dos lutadores: provocação antes do Fight!.
        [this.player, this.opponent].forEach(fighter => {
            fighter.tauntUntil = this.time.now + 1500;
            fighter.playAnimation('taunt', false);
        });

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

        // Hadoukens lançados um contra o outro colidem e se anulam,
        // em vez de se atravessarem.
        for (let i = 0; i < projectiles.length; i++) {
            const first = projectiles[i];

            if (!first.active || first.hasHit) continue;

            for (let j = i + 1; j < projectiles.length; j++) {
                const second = projectiles[j];

                if (
                    !second.active ||
                    second.hasHit ||
                    first.owner === second.owner
                ) {
                    continue;
                }

                const collided =
                    Phaser.Geom.Intersects.RectangleToRectangle(
                        first.getBounds(),
                        second.getBounds()
                    );

                if (collided) {
                    this.handleProjectileClash(first, second);
                    break;
                }
            }
        }

        projectiles.forEach(projectile => {
            if (!projectile || !projectile.active) return;

            if (this.projectileHits(projectile, this.player)) {
                this.handleProjectileHit(projectile, this.player);
            } else if (this.projectileHits(projectile, this.opponent)) {
                this.handleProjectileHit(projectile, this.opponent);
            }
        });
    }

    // O Hadouken passa por cima de quem está agachado e de quem
    // está no alto do pulo (pés acima da linha do projétil).
    projectileHits(projectile, fighter) {
        if (projectile.owner === fighter || !fighter.active) {
            return false;
        }

        if (fighter.isCrouching) {
            return false;
        }

        if (!fighter.isOnGround && fighter.y < projectile.y + 30) {
            return false;
        }

        const projectileRect = new Phaser.Geom.Rectangle(
            projectile.x - 45,
            projectile.y - 14,
            90,
            28
        );
        const hurtHeight = fighter.isCrouching ? 105 : 155;
        const fighterRect = new Phaser.Geom.Rectangle(
            fighter.x - 30,
            fighter.y - hurtHeight,
            60,
            hurtHeight
        );

        return Phaser.Geom.Intersects.RectangleToRectangle(
            projectileRect,
            fighterRect
        );
    }

    handleProjectileClash(first, second) {
        const clashX = (first.x + second.x) / 2;
        const clashY = (first.y + second.y) / 2;

        [first, second].forEach(projectile => {
            projectile.hasHit = true;

            if (projectile.body) {
                projectile.body.enable = false;
                projectile.body.setVelocity(0, 0);
            }

            projectile.destroy();
        });

        // Clarão no ponto da colisão.
        const flash = this.add
            .circle(clashX, clashY, 20, 0xffa502, 0.9)
            .setDepth(10);

        this.tweens.add({
            targets: flash,
            scaleX: 2.4,
            scaleY: 2.4,
            alpha: 0,
            duration: 240,
            onComplete: () => flash.destroy()
        });

        this.cameras.main.shake(70, 0.004);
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

        this.updateLightBeams(time);
        this.updateAudience(time);

        if (!this.roundActive || this.matchOver) {
            this.updateCamera();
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

        this.clampFightersToStage();
        this.updateCamera();
    }

    applyDamage(target, damage, direction) {
        if (!this.roundActive || this.matchOver) return;

        // Som de impacto só quando o golpe realmente atinge.
        this.sound.play('impact', { volume: 0.9 });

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

        // Se caiu durante o Hadouken (inclusive parado no ar),
        // destrava para o corpo ser lançado pelo nocaute.
        defeated.endSpecialLock(false);
        defeated.knockedOut = true;
        defeated.isAttacking = false;
        defeated.playAnimation('ko', false);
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

    winnerName(winner) {
        const character = winner === this.player
            ? this.playerCharacter
            : this.opponentCharacter;

        return character.name.split(' ')[0];
    }

    finishRound(winner) {
        if (!this.roundActive) return;

        this.roundActive = false;

        if (winner) {
            winner.victorious = true;
            winner.isAttacking = false;
            winner.body.setVelocityX(0);
            winner.playAnimation('victory', false);
        }

        if (winner === this.player) {
            this.playerWins++;
        } else if (winner === this.opponent) {
            this.opponentWins++;
        }

        this.hud.setScore(this.playerWins, this.opponentWins);

        if (winner === null) {
            this.hud.showMessage('EMPATE!');
        } else {
            this.hud.showMessage(`${this.winnerName(winner)} Wins`);
        }

        const matchWinner =
            this.playerWins >= 2 ? this.player :
            this.opponentWins >= 2 ? this.opponent :
            null;

        if (matchWinner) {
            this.matchOver = true;

            this.hud.showMessage(
                `${this.winnerName(matchWinner)} Wins`
            );

            // Ao terminar a luta, volta para a tela de menu.
            this.time.delayedCall(2800, () => {
                const music = this.sound.get('fight-music');
                if (music?.isPlaying) {
                    music.stop();
                }
                this.scene.start('MenuScene');
            });
            return;
        }

        this.roundNumber++;
        this.time.delayedCall(2600, () => {
            this.startRound();
        });
    }
}
