function iniciarJogo() {
    const config = {
        type: Phaser.AUTO,
        width: 800,
        height: 450,
        parent: 'game-container',
        backgroundColor: '#2c3e50',
        physics: { default: 'arcade', arcade: { gravity: { y: 1000 }, debug: false } },
        scene: { create: create, update: update }
    };

    new Phaser.Game(config);
    let p1, p2, chao, projeteis, barraP1, barraP2, textoStatus, textoTempo, textoModoTopo;
    let teclasP1, teclasP2, teclaModo, fimDeJogo = false, contraCPU = true, tempoRestante = 99;

    function create() {
        fimDeJogo = false;
        tempoRestante = 99;

        this.add.rectangle(400, 225, 800, 450, 0x1a252f);
        chao = this.add.rectangle(400, 420, 800, 60, 0x34495e);
        this.physics.add.existing(chao, true);

        p1 = criarLutador(this, 200, 300, 0x3498db, 1);
        p2 = criarLutador(this, 600, 300, 0xe74c3c, -1);
        this.physics.add.collider(p1, chao);
        this.physics.add.collider(p2, chao);
        this.physics.add.collider(p1, p2);

        projeteis = this.physics.add.group({ allowGravity: false });
        this.physics.add.overlap(projeteis, p1, (l, pr) => { if (pr.dono !== l) { aplicarDano(this, l, 15, pr.direcao); pr.destroy(); } });
        this.physics.add.overlap(projeteis, p2, (l, pr) => { if (pr.dono !== l) { aplicarDano(this, l, 15, pr.direcao); pr.destroy(); } });

        this.add.rectangle(180, 40, 304, 24, 0x000000);
        barraP1 = this.add.rectangle(30, 40, 300, 20, 0x2ecc71).setOrigin(0, 0.5);
        this.add.rectangle(620, 40, 304, 24, 0x000000);
        barraP2 = this.add.rectangle(770, 40, 300, 20, 0x2ecc71).setOrigin(1, 0.5);

        textoTempo = this.add.text(400, 38, '99', { fontSize: '34px', fontStyle: 'bold', fill: '#f1c40f', stroke: '#000', strokeThickness: 5 }).setOrigin(0.5);
        textoModoTopo = this.add.text(400, 70, 'P1 vs CPU', { fontSize: '13px', fontStyle: 'bold', fill: '#ccc' }).setOrigin(0.5);
        textoStatus = this.add.text(400, 210, '', { fontSize: '40px', fontStyle: 'bold', fill: '#f1c40f', stroke: '#000', strokeThickness: 6 }).setOrigin(0.5);

        this.time.addEvent({
            delay: 1000, loop: true,
            callback: () => {
                if (!fimDeJogo && tempoRestante > 0) {
                    tempoRestante--;
                    textoTempo.setText(tempoRestante);
                    if (tempoRestante === 0) encerrarPorTempo();
                }
            }
        });

        teclasP1 = this.input.keyboard.addKeys({ esq: 'A', dir: 'D', pulo: 'W', agachar: 'S', soco: 'F', chute: 'G' });
        teclasP2 = this.input.keyboard.addKeys({ esq: 'LEFT', dir: 'RIGHT', pulo: 'UP', agachar: 'DOWN', soco: 'ENTER', chute: 'SHIFT' });
        teclaModo = this.input.keyboard.addKey('M');
    }

    function update(time) {
        if (Phaser.Input.Keyboard.JustDown(teclaModo)) {
            contraCPU = !contraCPU;
            textoModoTopo.setText(contraCPU ? 'P1 vs CPU' : 'P1 vs P2');
            document.getElementById('modo-texto').textContent = contraCPU
                ? 'MODO VS CPU (Aperte M para mudar para 2 Jogadores)'
                : 'Setas (Mover) | Enter (Soco) | Shift (Chute) | ↓→+Enter (Hadouken) | →↓→+Enter (Shoryuken) | [M: CPU]';
        }
        if (fimDeJogo) {
            if (this.input.keyboard.checkDown(this.input.keyboard.addKey('R'), 500)) this.scene.restart();
            return;
        }
        p1.direcao = (p1.x < p2.x) ? 1 : -1;
        p2.direcao = (p2.x < p1.x) ? 1 : -1;

        controlarLutador(this, p1, p2, teclasP1, projeteis, aplicarDano, time);
        contraCPU ? controlarIA(this, p2, p1, time, projeteis, aplicarDano) : controlarLutador(this, p2, p1, teclasP2, projeteis, aplicarDano, time);

        atualizarVisualLutador(p1);
        atualizarVisualLutador(p2);
    }

    function aplicarDano(cena, alvo, danoBase, dir) {
        const danoFinal = alvo.defendendo ? Math.ceil(danoBase * 0.2) : danoBase;
        alvo.vida = Math.max(0, alvo.vida - danoFinal);
        cena.cameras.main.shake(alvo.defendendo ? 40 : 100, alvo.defendendo ? 0.004 : 0.01);
        alvo.body.setVelocityX((alvo.defendendo ? 80 : 160) * dir);
        barraP1.width = (p1.vida / 100) * 300;
        barraP2.width = (p2.vida / 100) * 300;

        if (alvo.vida <= 0) {
            fimDeJogo = true;
            const vencedor = (alvo === p1) ? (contraCPU ? 'CPU VENCEU!' : 'JOGADOR 2 VENCEU!') : 'JOGADOR 1 VENCEU!';
            textoStatus.setText(`K.O.!\n${vencedor}\n(Aperte R para reiniciar)`).setAlign('center');
        }
    }

    function encerrarPorTempo() {
        fimDeJogo = true;
        let msg = 'EMPATE!';
        if (p1.vida > p2.vida) msg = 'JOGADOR 1 VENCEU!';
        else if (p2.vida > p1.vida) msg = contraCPU ? 'CPU VENCEU!' : 'JOGADOR 2 VENCEU!';
        textoStatus.setText(`TEMPO ESGOTADO!\n${msg}\n(Aperte R para reiniciar)`).setAlign('center');
    }
}

const s = document.createElement('script');
s.src = ['https:/', 'cdn.jsdelivr.net', 'npm', 'phaser@3.80.1', 'dist', 'phaser.min.js'].join('/');
s.onload = iniciarJogo;
document.body.appendChild(s);

