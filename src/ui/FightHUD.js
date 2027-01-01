const Phaser = globalThis.Phaser;

export class FightHUD {
    constructor(scene) {
        this.scene = scene;

        scene.add.rectangle(180, 40, 304, 24, 0x000000);
        scene.add.rectangle(620, 40, 304, 24, 0x000000);

        this.playerBar = scene.add
            .rectangle(30, 40, 300, 20, 0x2ecc71)
            .setOrigin(0, 0.5);

        this.opponentBar = scene.add
            .rectangle(770, 40, 300, 20, 0x2ecc71)
            .setOrigin(1, 0.5);

        this.timerText = scene.add.text(400, 38, '99', {
            fontSize: '34px',
            fontStyle: 'bold',
            fill: '#f1c40f',
            stroke: '#000',
            strokeThickness: 5
        }).setOrigin(0.5);

        this.roundText = scene.add.text(400, 92, 'Round 1', {
            fontSize: '16px',
            fontStyle: 'bold',
            fill: '#ffffff'
        }).setOrigin(0.5);

        this.modeText = scene.add.text(400, 70, 'P1 vs CPU', {
            fontSize: '13px',
            fontStyle: 'bold',
            fill: '#ccc'
        }).setOrigin(0.5);

        this.scoreText = scene.add.text(400, 112, '0 - 0', {
            fontSize: '14px',
            fontStyle: 'bold',
            fill: '#f1c40f'
        }).setOrigin(0.5);

        this.statusText = scene.add.text(400, 210, '', {
            fontSize: '40px',
            fontStyle: 'bold',
            fill: '#f1c40f',
            stroke: '#000',
            strokeThickness: 6
        }).setOrigin(0.5);
    }

    updateHealth(playerHealth, opponentHealth) {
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
