const Phaser = globalThis.Phaser;

export class FightHUD {
    constructor(scene, playerName = '', opponentName = '') {
        this.scene = scene;

        this.playerFrame = scene.add.rectangle(0, 40, 304, 24, 0x000000);
        this.opponentFrame = scene.add.rectangle(0, 40, 304, 24, 0x000000);

        this.playerBar = scene.add
            .rectangle(0, 40, 300, 20, 0x2ecc71)
            .setOrigin(0, 0.5);

        this.opponentBar = scene.add
            .rectangle(0, 40, 300, 20, 0x2ecc71)
            .setOrigin(1, 0.5);

        // Nome do lutador na sua barra de energia.
        this.playerName = scene.add.text(0, 40, playerName, {
            fontSize: '14px',
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 3
        }).setOrigin(0, 0.5);

        this.opponentName = scene.add.text(0, 40, opponentName, {
            fontSize: '14px',
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 3
        }).setOrigin(1, 0.5);

        this.timerText = scene.add.text(0, 38, '99', {
            fontSize: '34px',
            fontStyle: 'bold',
            fill: '#f1c40f',
            stroke: '#000',
            strokeThickness: 5
        }).setOrigin(0.5);

        this.modeText = scene.add.text(0, 70, 'P1 vs CPU', {
            fontSize: '13px',
            fontStyle: 'bold',
            fill: '#ccc'
        }).setOrigin(0.5);

        this.roundText = scene.add.text(0, 92, 'Round 1', {
            fontSize: '16px',
            fontStyle: 'bold',
            fill: '#ffffff'
        }).setOrigin(0.5);

        this.scoreText = scene.add.text(0, 112, '0 - 0', {
            fontSize: '14px',
            fontStyle: 'bold',
            fill: '#f1c40f'
        }).setOrigin(0.5);

        this.statusText = scene.add.text(0, 210, '', {
            fontSize: '40px',
            fontStyle: 'bold',
            fill: '#f1c40f',
            stroke: '#000',
            strokeThickness: 6
        }).setOrigin(0.5);

        // HUD fixo na tela: não acompanha a câmera pelo palco.
        [
            this.playerFrame,
            this.opponentFrame,
            this.playerBar,
            this.opponentBar,
            this.playerName,
            this.opponentName,
            this.timerText,
            this.roundText,
            this.modeText,
            this.scoreText,
            this.statusText
        ].forEach(element => {
            element.setScrollFactor(0);
            element.setDepth(20);
        });

        this.layout(800, 450, 800, 450);
    }

    // Reorganiza o HUD para a largura/altura visíveis da tela,
    // com as barras encostadas nas bordas em qualquer tamanho.
    layout(viewWidth, viewHeight, screenWidth, screenHeight) {
        // Com zoom de câmera, o HUD (scrollFactor 0) é desenhado
        // deslocado; o offset compensa para encostar nas bordas.
        const offsetX = (screenWidth - viewWidth) / 2;
        const offsetY = (screenHeight - viewHeight) / 2;
        const margin = 24;
        const center = screenWidth / 2;
        const barWidth = Math.min(
            300,
            viewWidth / 2 - margin - 46
        );

        this.barWidth = barWidth;

        this.playerFrame
            .setPosition(offsetX + margin + barWidth / 2, offsetY + 80)
            .setSize(barWidth + 4, 24);
        this.opponentFrame
            .setPosition(offsetX + viewWidth - margin - barWidth / 2, offsetY + 80)
            .setSize(barWidth + 4, 24);

        this.playerBar
            .setPosition(offsetX + margin + 2, offsetY + 80)
            .setSize(barWidth, 20);
        this.opponentBar
            .setPosition(offsetX + viewWidth - margin - 2, offsetY + 80)
            .setSize(barWidth, 20);

        this.playerName.setPosition(offsetX + margin + 10, offsetY + 80);
        this.opponentName.setPosition(offsetX + viewWidth - margin - 10, offsetY + 80);

        this.timerText.setPosition(center, offsetY + 78);
        this.modeText.setPosition(center, offsetY + 110);
        this.roundText.setPosition(center, offsetY + 132);
        this.scoreText.setPosition(center, offsetY + 152);
        this.statusText.setPosition(center, offsetY + viewHeight / 2 - 20);

        if (this.lastHealth) {
            this.updateHealth(...this.lastHealth);
        }
    }

    updateHealth(playerHealth, opponentHealth) {
        this.lastHealth = [playerHealth, opponentHealth];

        const playerRatio = Phaser.Math.Clamp(playerHealth / 100, 0, 1);
        const opponentRatio = Phaser.Math.Clamp(opponentHealth / 100, 0, 1);

        this.playerBar.setScale(playerRatio, 1);
        this.opponentBar.setScale(opponentRatio, 1);
    }

    resetRound() {
        this.updateHealth(100, 100);
        this.setTime(99);
    }

    setTime(value) {
        this.timerText.setText(String(value));
    }

    setRound(roundNumber) {
        this.roundText.setText(`Round ${roundNumber}`);
    }

    setScore(playerWins, opponentWins) {
        this.scoreText.setText(`${playerWins} - ${opponentWins}`);
    }

    setMode(isCpuMode) {
        const label = isCpuMode ? 'P1 vs CPU' : 'P1 vs P2';
        const description = isCpuMode
            ? 'MODO VS CPU (aperte M para mudar para 2 jogadores)'
            : 'Setas mover | Enter soco | Shift chute | M: CPU';

        this.modeText.setText(label);

        const element = document.getElementById('modo-texto');
        if (element) {
            element.textContent = description;
        }
    }

    showMessage(message) {
        this.statusText
            .setText(message)
            .setAlign('center');
    }

    clearMessage() {
        this.statusText.setText('');
    }
}
