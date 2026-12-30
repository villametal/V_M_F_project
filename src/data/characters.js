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
                frameHeight: 666,
                start: 0,
                end: 1,
                frameRate: 4
            },
            walk: {
                texture: 'wendell-walk',
                asset: 'assets/sprites/wendell-walk.webp',
                frameWidth: 445,
                frameHeight: 666,
                start: 0,
                end: 1,
                frameRate: 7
            },
            hadouken: {
                texture: 'wendell-hadouken',
                asset: 'assets/sprites/wendell-hadouken.webp',
                frameWidth: 830,
                frameHeight: 745,
                start: 0,
                end: 4,
                frameRate: 9
            }
        }
    }
];

export const PROJECTILE = {
    texture: 'hadouken-projectile',
    asset: 'assets/sprites/hadouken.webp',
    frameWidth: 425,
    frameHeight: 187,
    start: 0,
    end: 1,
    frameRate: 10
};
