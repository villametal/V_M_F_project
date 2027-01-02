import { MenuScene } from './scenes/MenuScene.js?v=villa-metal-19';
import { FightScene } from './scenes/FightScene.js?v=villa-metal-19';

const Phaser = globalThis.Phaser;

if (!Phaser) {
    throw new Error('Phaser não foi carregado. Verifique o arquivo phaser.js.');
}

const config = {
    type: Phaser.AUTO,
    parent: 'game-container',
    backgroundColor: '#101820',
    scale: {
        // Preenche toda a extensão da janela do navegador, mesmo
        // sem tela cheia, mantendo a proporção do jogo (800x450).
        mode: Phaser.Scale.ENVELOP,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 800,
        height: 450,
        autoRound: true,
        fullscreenTarget: 'game-container'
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

const game = new Phaser.Game(config);

// Em retrato (celular em pé), encaixa inteiro sem cortar as
// laterais; em paisagem/desktop, preenche a tela toda.
const applyScaleMode = () => {
    const aspect = window.innerWidth / window.innerHeight;
    const mode = aspect < 1.1
            ? Phaser.Scale.FIT
            : Phaser.Scale.ENVELOP;

    if (game.scale.scaleMode !== mode) {
        game.scale.scaleMode = mode;
        game.scale.refresh();
    }
};
window.addEventListener('resize', applyScaleMode);
window.addEventListener('orientationchange', applyScaleMode);
applyScaleMode();

// Recalcula a escala depois que a página assenta; sem isso o
// canvas pode nascer com o tamanho errado no desktop e o jogo
// fica preso no canto superior da tela.
game.events.once('ready', () => game.scale.refresh());
window.addEventListener('load', () => game.scale.refresh());
setTimeout(() => game.scale.refresh(), 150);

// Botão de mudo: silencia só as músicas (Intro/Fight), mantendo
// os sons dos golpes e impactos.
window.__musicMuted = localStorage.getItem('vmf-music-muted') === '1';

window.__setMusicMuted = muted => {
    window.__musicMuted = muted;
    localStorage.setItem('vmf-music-muted', muted ? '1' : '0');

    game.sound.sounds
        .filter(sound =>
            sound.key === 'intro-music' ||
            sound.key === 'fight-music'
        )
        .forEach(music => music.setMute(muted));
};


// Pausa durante a luta (janela de Controles ou botão Pause).
let pausedByUi = false;

window.__setGamePaused = paused => {
    if (paused && game.scene.isActive('FightScene')) {
        pausedByUi = true;
        game.scene.pause('FightScene');
    } else if (!paused && pausedByUi) {
        pausedByUi = false;
        game.scene.resume('FightScene');
    }
};

window.__pauseAction = action => {
    const fight = game.scene.getScene('FightScene');
    const wasPaused = pausedByUi;

    pausedByUi = false;

    if (action === 'continuar') {
        if (wasPaused) {
            game.scene.resume('FightScene');
        }
    } else if (action === 'reiniciar') {
        if (game.scene.isActive('FightScene') || wasPaused) {
            game.scene.resume('FightScene');
            fight.scene.restart();
        }
    } else if (action === 'menu') {
        const music = game.sound.get('fight-music');
        if (music?.isPlaying) {
            music.stop();
        }
        game.scene.resume('FightScene');
        fight.scene.start('MenuScene');
    }
};
