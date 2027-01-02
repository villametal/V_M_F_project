import { CHARACTERS } from '../data/characters.js?v=villa-metal-21';

const Phaser = globalThis.Phaser;

// Segundo Wendell provisório, só para testar o seletor até
// entrarem outros lutadores.
const SELECTABLE = [
    ...CHARACTERS,
    { ...CHARACTERS[0], id: `${CHARACTERS[0].id}-2` }
];

export class MenuScene extends Phaser.Scene {
    constructor() {
        super('MenuScene');
    }

    preload() {
        // Idle dos personagens para a seleção.
        CHARACTERS.forEach(character => {
            const idle = character.animations.idle;
            this.load.spritesheet(idle.texture, idle.asset, {
                frameWidth: idle.frameWidth,
                frameHeight: idle.frameHeight
            });
        });

        this.load.image(
            'logo-villa-metal-fighters',
            'assets/ui/logo-villa-metal-fighters.webp'
        );
        this.load.audio('intro-music', 'assets/audio/intro.mp3');
    }

    create() {
        // Ao voltar do fim da luta, o teclado precisa ser
        // reativado (startFight desativa para não repetir).
        this.input.keyboard.enabled = true;
        this.selectedIndex = 0;
        this.cards = [];

        this.add.rectangle(400, 225, 800, 450, 0x101820);

        // Conteúdo em 800x450; a escala do Phaser preenche a tela.
        this.content = this.add.container(400, 225);

        const logo = this.add.image(0, -118, 'logo-villa-metal-fighters')
            .setDisplaySize(240, 139);

        const subtitle = this.add.text(0, -28, 'Escolha seu Metaleiro', {
            fontSize: '24px',
            fontStyle: 'bold',
            color: '#ffffff'
        }).setOrigin(0.5);

        this.content.add([logo, subtitle]);
        this.createCharacterCards();

        this.leftKey = this.input.keyboard.addKey('LEFT');
        this.rightKey = this.input.keyboard.addKey('RIGHT');
        this.aKey = this.input.keyboard.addKey('A');
        this.dKey = this.input.keyboard.addKey('D');
        this.enterKey = this.input.keyboard.addKey('ENTER');
        // Os botões de golpe (toque ou F/G) começam a luta.
        this.punchKey = this.input.keyboard.addKey('F');
        this.kickKey = this.input.keyboard.addKey('G');

        // Garante que o canvas preencha a janela ao entrar na cena.
        this.time.delayedCall(700, () => this.scale.refresh());

        this.updateSelection();
        this.playIntroMusic();
    }

    // Música da tela de menu, em loop. Navegadores bloqueiam áudio
    // antes da primeira interação, então ela começa no desbloqueio
    // (primeira tecla ou clique) se ainda não puder tocar.
    playIntroMusic() {
        const start = () => {
            let music = this.sound.get('intro-music');

            if (!music) {
                music = this.sound.add('intro-music', {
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

    createCharacterCards() {
        const gap = 240;
        const startX = -((SELECTABLE.length - 1) * gap) / 2;

        SELECTABLE.forEach((character, index) => {
            const x = startX + index * gap;

            // Sem moldura: só um brilho no chão sob o selecionado.
            const glow = this.add.ellipse(x, 110, 150, 26, 0xf1c40f, 0.35);

            const idle = character.animations.idle;
            const animationKey = `${character.id}-idle`;

            if (!this.anims.exists(animationKey)) {
                this.anims.create({
                    key: animationKey,
                    frames: this.anims.generateFrameNumbers(
                        idle.texture,
                        { start: idle.start, end: idle.end }
                    ),
                    frameRate: idle.frameRate,
                    repeat: -1
                });
            }

            const fighterPreview = this.add
                .sprite(x, 112, idle.texture, 0)
                .setOrigin(0.5, 1)
                .setScale(0.17)
                .play(animationKey);

            const name = this.add.text(x, 130, character.name, {
                fontSize: '17px',
                fontStyle: 'bold',
                color: '#ffffff'
            }).setOrigin(0.5);

            // Toque/clique no lutador: seleciona; tocar de novo no
            // já selecionado começa a luta.
            fighterPreview.setInteractive({ useHandCursor: true });
            fighterPreview.on('pointerdown', () => {
                if (this.selectedIndex === index) {
                    this.startFight();
                } else {
                    this.selectedIndex = index;
                    this.updateSelection();
                }
            });

            this.content.add([glow, fighterPreview, name]);
            this.cards.push({ glow, fighterPreview, name });
        });
    }

    update() {
        const previous = this.selectedIndex;

        if (
            Phaser.Input.Keyboard.JustDown(this.leftKey) ||
            Phaser.Input.Keyboard.JustDown(this.aKey)
        ) {
            this.selectedIndex =
                (this.selectedIndex - 1 + SELECTABLE.length) % SELECTABLE.length;
        }

        if (
            Phaser.Input.Keyboard.JustDown(this.rightKey) ||
            Phaser.Input.Keyboard.JustDown(this.dKey)
        ) {
            this.selectedIndex =
                (this.selectedIndex + 1) % SELECTABLE.length;
        }

        if (previous !== this.selectedIndex) {
            this.updateSelection();
        }

        if (
            Phaser.Input.Keyboard.JustDown(this.enterKey) ||
            Phaser.Input.Keyboard.JustDown(this.punchKey) ||
            Phaser.Input.Keyboard.JustDown(this.kickKey)
        ) {
            this.startFight();
        }
    }

    updateSelection() {
        this.cards.forEach((card, index) => {
            const selected = index === this.selectedIndex;

            card.glow.setVisible(selected);
            card.fighterPreview.setScale(selected ? 0.19 : 0.17);
            card.name.setColor(selected ? '#f1c40f' : '#ffffff');
        });

    }

    startFight() {
        this.input.keyboard.enabled = false;

        this.scene.start('FightScene', {
            playerCharacter: SELECTABLE[this.selectedIndex]
        });
    }
}
