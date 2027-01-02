import { MenuScene } from './scenes/MenuScene.js';
import { FightScene } from './scenes/FightScene.js?v=hadouken-ground-fix-4';

const Phaser = globalThis.Phaser;

if (!Phaser) {
    throw new Error('Phaser não foi carregado. Verifique o arquivo phaser.js.');
}

const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 450,
    parent: 'game-container',
    backgroundColor: '#2c3e50',
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 800,
        height: 450
    },
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 1000 },
            debug: false
        }
    },
    scene: [MenuScene, FightScene]
};

new Phaser.Game(config);
