export const CHARACTERS = [
    {
        id: 'wendell-lemos',
        name: 'Wendell Lemos',
        color: 0x222222,
        description: 'Guitarrista do rock.',
        animations: {
            idle: {
                texture: 'wendell-idle',
                asset: 'assets/sprites/wendell-idle.webp',
                frameWidth: 445,
                frameHeight: 745,
                start: 0,
                end: 1,
                frameRate: 3
            },
            walk: {
                texture: 'wendell-walk',
                asset: 'assets/sprites/wendell-walk.webp',
                frameWidth: 445,
                frameHeight: 745,
                start: 0,
                end: 1,
                frameRate: 5
            },
            hadouken: {
                texture: 'wendell-hadouken',
                asset: 'assets/sprites/wendell-hadouken.webp',
                frameWidth: 830,
                frameHeight: 745,
                start: 0,
                end: 4,
                // Um pouco mais rápido que os 5fps originais.
                frameRate: 6,
                repeat: 0
            },
            // Sprites enviados por Bru. originY alinha os pés do
            // desenho com a posição do lutador (origem na base),
            // já que cada folha tem uma altura de frame diferente.
            down: {
                texture: 'wendell-down',
                asset: 'assets/sprites/wendell-down.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 0,
                frameRate: 1,
                originY: 0.999
            },
            jump: {
                texture: 'wendell-jump',
                asset: 'assets/sprites/wendell-jump.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 1,
                frameRate: 1,
                originY: 0.999
            },
            punch: {
                texture: 'wendell-punch',
                asset: 'assets/sprites/wendell-punch.webp',
                frameWidth: 900,
                frameHeight: 745,
                start: 0,
                end: 2,
                frameRate: 16,
                repeat: 0,
                originY: 0.999
            },
            kick: {
                texture: 'wendell-kick',
                asset: 'assets/sprites/wendell-kick.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 3,
                frameRate: 13,
                repeat: 0,
                originY: 1
            },
            victory: {
                texture: 'wendell-victory',
                asset: 'assets/sprites/wendell-victory.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 5,
                frameRate: 6,
                repeat: 0,
                originY: 0.988
            },
            taunt: {
                texture: 'wendell-taunt',
                asset: 'assets/sprites/wendell-taunt.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 5,
                frameRate: 7,
                repeat: 0,
                originY: 0.988
            },
            punchDown: {
                texture: 'wendell-punch-down',
                asset: 'assets/sprites/wendell-punch-down.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 2,
                frameRate: 14,
                repeat: 0,
                originY: 0.988
            },
            kickDown: {
                texture: 'wendell-kick-down',
                asset: 'assets/sprites/wendell-kick-down.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 2,
                frameRate: 12,
                repeat: 0,
                originY: 0.988
            },
            hurt: {
                texture: 'wendell-hurt',
                asset: 'assets/sprites/wendell-hurt.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 3,
                frameRate: 12,
                repeat: 0,
                originY: 0.988
            },
            hurtDown: {
                texture: 'wendell-hurt-down',
                asset: 'assets/sprites/wendell-hurt-down.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 1,
                frameRate: 7,
                repeat: 0,
                originY: 0.988
            },
            ko: {
                texture: 'wendell-ko',
                asset: 'assets/sprites/wendell-ko.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 5,
                frameRate: 7,
                repeat: 0,
                originY: 0.988
            },
            jumpFront: {
                texture: 'wendell-jump-front',
                asset: 'assets/sprites/wendell-jump-front.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 5,
                frameRate: 6,
                repeat: 0,
                originY: 0.988
            },
            jumpBack: {
                texture: 'wendell-jump-back',
                asset: 'assets/sprites/wendell-jump-back.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 5,
                frameRate: 6,
                repeat: 0,
                originY: 0.988
            },
            block: {
                texture: 'wendell-block',
                asset: 'assets/sprites/wendell-block.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 1,
                frameRate: 4,
                originY: 0.988
            },
            blockDown: {
                texture: 'wendell-block-down',
                asset: 'assets/sprites/wendell-block-down.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 1,
                frameRate: 4,
                originY: 0.988
            },
            blockAir: {
                texture: 'wendell-block-air',
                asset: 'assets/sprites/wendell-block-air.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 1,
                frameRate: 4,
                originY: 0.988
            },
            tatsumaki: {
                texture: 'wendell-tatsumaki',
                asset: 'assets/sprites/wendell-tatsumaki.webp',
                frameWidth: 1000,
                frameHeight: 800,
                start: 0,
                end: 5,
                frameRate: 14,
                repeat: -1,
                originY: 0.988
            },
            shoryuken: {
                texture: 'wendell-shoryuken',
                asset: 'assets/sprites/wendell-shoryuken.webp',
                frameWidth: 900,
                frameHeight: 900,
                start: 0,
                end: 7,
                frameRate: 12,
                repeat: 0,
                originY: 0.978
            }
        }
    }
];

export const PROJECTILE = {
    texture: 'hadouken-projectile',
    asset: 'assets/sprites/hadouken.webp',
    frameWidth: 583,
    frameHeight: 187,
    start: 0,
    end: 1,
    frameRate: 7
};
