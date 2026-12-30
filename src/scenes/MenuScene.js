import { CHARACTERS } from '../data/characters.js';

const Phaser = globalThis.Phaser;

export class MenuScene extends Phaser.Scene {
    constructor() {
        super('MenuScene');
    }

    create() {
        this.selectedIndex = 0;
        this.cards = [];

        this.add.rectangle(400, 225, 800, 450, 0x101820);

        this.add.text(400, 55, 'MINI STREET FIGHTER', {
            fontSize: '38px',
            fontStyle: 'bold',
            color: '#f1c40f',
            stroke: '#000000',
            strokeThickness: 6
        }).setOrigin(0.5);

        this.add.text(400, 105, 'SELECIONE SEU PERSONAGEM', {
            fontSize: '20px',
            fontStyle: 'bold',
            color: '#ffffff'
        }).setOrigin(0.5);

        this.createCharacterCards();

        this.instructionText = this.add.text(
            400,
            385,
            'A/D ou ←/→: selecionar    ENTER: começar    F: tela cheia',
            {
                fontSize: '17px',
                color: '#dddddd'
            }
        ).setOrigin(0.5);

        this.statusText = this.add.text(400, 420, '', {
            fontSize: '14px',
            color: '#aaaaaa'
        }).setOrigin(0.5);

        this.leftKey = this.input.keyboard.addKey('LEFT');
        this.rightKey = this.input.keyboard.addKey('RIGHT');
        this.aKey = this.input.keyboard.addKey('A');
        this.dKey = this.input.keyboard.addKey('D');
        this.enterKey = this.input.keyboard.addKey('ENTER');
        this.fullscreenKey = this.input.keyboard.addKey('F');

        this.updateSelection();
    }

    createCharacterCards() {
        const startX = 180;
        const gap = 220;

        CHARACTERS.forEach((character, index) => {
            const x = startX + index * gap;
            const card = this.add.rectangle(
                x,
                235,
                180,
                210,
                0x263746
            );

            const fighterPreview = this.add.rectangle(
                x,
                220,
                52,
                100,
                character.color
            );

            const name = this.add.text(x, 305, character.name, {
                fontSize: '16px',
                fontStyle: 'bold',
                color: '#ffffff'
            }).setOrigin(0.5);

            const description = this.add.text(x, 335, character.description, {
                fontSize: '11px',
                color: '#bbbbbb',
                align: 'center',
                wordWrap: { width: 150 }
            }).setOrigin(0.5);

            this.cards.push({
                card,
                fighterPreview,
                name,
                description
            });
        });
    }

    update() {
        const previous = this.selectedIndex;

        if (
            Phaser.Input.Keyboard.JustDown(this.leftKey) ||
            Phaser.Input.Keyboard.JustDown(this.aKey)
        ) {
            this.selectedIndex =
                (this.selectedIndex - 1 + CHARACTERS.length) % CHARACTERS.length;
        }

        if (
            Phaser.Input.Keyboard.JustDown(this.rightKey) ||
            Phaser.Input.Keyboard.JustDown(this.dKey)
        ) {
            this.selectedIndex =
                (this.selectedIndex + 1) % CHARACTERS.length;
        }

        if (previous !== this.selectedIndex) {
            this.updateSelection();
        }

        if (Phaser.Input.Keyboard.JustDown(this.fullscreenKey)) {
            this.toggleFullscreen();
        }

        if (Phaser.Input.Keyboard.JustDown(this.enterKey)) {
            this.startFight();
        }
    }

    updateSelection() {
        this.cards.forEach((card, index) => {
            const selected = index === this.selectedIndex;

            card.card
                .setStrokeStyle(selected ? 5 : 1, selected ? 0xf1c40f : 0x52616b);

            card.fighterPreview.setScale(selected ? 1.12 : 1);
            card.name.setColor(selected ? '#f1c40f' : '#ffffff');
        });

        this.statusText.setText(
            `Selecionado: ${CHARACTERS[this.selectedIndex].name}`
        );
    }

    toggleFullscreen() {
        if (this.scale.isFullscreen) {
            this.scale.stopFullscreen();
        } else {
            this.scale.startFullscreen();
        }
    }

    startFight() {
        this.input.keyboard.enabled = false;

        this.scene.start('FightScene', {
            playerCharacter: CHARACTERS[this.selectedIndex]
        });
    }
}
