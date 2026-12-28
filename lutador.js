function criarLutador(cena, x, y, cor, dir) {
    const l = cena.add.rectangle(x, y, 50, 100, cor);
    cena.physics.add.existing(l);
    l.body.setCollideWorldBounds(true);
    l.vida = 100; l.direcao = dir; l.atacando = false; l.podeEspecial = true;
    l.defendendo = false; l.agachado = false; l.tempoDecisaoIA = 0; l.acaoAtualIA = 'parado';
    l.bufferComandos = [];
    l.escudo = cena.add.rectangle(x, y, 10, 95, 0xffffff, 0.85).setVisible(false);
    return l;
}

function atualizarVisualLutador(l) {
    const alturaAlvo = l.agachado ? 55 : 100;
    if (l.height !== alturaAlvo) {
        l.setSize(50, alturaAlvo);
        l.body.setSize(50, alturaAlvo);
    }
    l.escudo.setVisible(l.defendendo);
    l.escudo.setSize(10, alturaAlvo - 5);
    l.escudo.setPosition(l.x + (30 * l.direcao), l.y);
}

function registrarComando(l, acao, tempoAtual) {
    const ultimo = l.bufferComandos[l.bufferComandos.length - 1];
    if (!ultimo || ultimo.acao !== acao) {
        l.bufferComandos.push({ acao: acao, tempo: tempoAtual });
        if (l.bufferComandos.length > 8) l.bufferComandos.shift();
    } else {
        ultimo.tempo = tempoAtual;
    }
}

function verificarComandoSoco(l, tempoAtual) {
    const recentes = l.bufferComandos.filter(c => (tempoAtual - c.tempo) <= 600).map(c => c.acao);
    for (let i = 0; i < recentes.length - 2; i++) {
        if (recentes[i] === 'FRENTE' && recentes[i + 1] === 'BAIXO' && recentes[i + 2] === 'FRENTE') return 'SHORYUKEN';
    }
    const curtos = l.bufferComandos.filter(c => (tempoAtual - c.tempo) <= 450).map(c => c.acao);
    for (let i = 0; i < curtos.length - 1; i++) {
        if (curtos[i] === 'BAIXO' && curtos[i + 1] === 'FRENTE') return 'HADOUKEN';
    }
    return null;
}

function verificarComandoChute(l, tempoAtual) {
    const curtos = l.bufferComandos.filter(c => (tempoAtual - c.tempo) <= 450).map(c => c.acao);
    for (let i = 0; i < curtos.length - 1; i++) {
        if (curtos[i] === 'BAIXO' && curtos[i + 1] === 'TRAS') return 'TATSUMAKI';
    }
    return null;
}

function controlarLutador(cena, l, op, t, projeteis, aoAplicarDano, tempoAtual) {
    const noChao = l.body.touching.down;
    const teclaFrente = (l.direcao === 1) ? t.dir : t.esq;
    const teclaTras = (l.direcao === 1) ? t.esq : t.dir;

    if (t.agachar.isDown) registrarComando(l, 'BAIXO', tempoAtual);
    else if (teclaFrente.isDown) registrarComando(l, 'FRENTE', tempoAtual);
    else if (teclaTras.isDown) registrarComando(l, 'TRAS', tempoAtual);

    l.agachado = t.agachar.isDown && noChao && !l.atacando;
    l.defendendo = teclaTras.isDown && noChao && !l.atacando && !l.agachado;

    if (!l.atacando) {
        l.body.setVelocityX(l.agachado ? 0 : (t.esq.isDown ? -220 : (t.dir.isDown ? 220 : 0)));
    }
    if (t.pulo.isDown && noChao && !l.agachado && !l.atacando) l.body.setVelocityY(-520);

    if (Phaser.Input.Keyboard.JustDown(t.soco) && !l.atacando) {
        const esp = verificarComandoSoco(l, tempoAtual);
        if (esp === 'SHORYUKEN' && noChao) {
            l.bufferComandos = [];
            executarShoryuken(cena, l, op, aoAplicarDano);
        } else if (esp === 'HADOUKEN' && l.podeEspecial) {
            l.bufferComandos = [];
            soltarEspecial(cena, l, projeteis);
        } else {
            executarGolpe(cena, l, op, 'soco', aoAplicarDano);
        }
    }

    if (Phaser.Input.Keyboard.JustDown(t.chute) && !l.atacando) {
        if (verificarComandoChute(l, tempoAtual) === 'TATSUMAKI') {
            l.bufferComandos = [];
            executarTatsumaki(cena, l, op, aoAplicarDano);
        } else {
            executarGolpe(cena, l, op, 'chute', aoAplicarDano);
        }
    }
}

function controlarIA(cena, cpu, jogador, tempoAtual, projeteis, aoAplicarDano) {
    const dist = Math.abs(jogador.x - cpu.x);
    cpu.defendendo = false;
    cpu.agachado = false;

    projeteis.getChildren().forEach((proj) => {
        if (proj.dono === jogador && Math.abs(proj.x - cpu.x) < 170 && cpu.body.touching.down) {
            if (Math.random() < 0.5) cpu.body.setVelocityY(-520);
            else cpu.agachado = true;
        }
    });

    if (tempoAtual > cpu.tempoDecisaoIA) {
        cpu.tempoDecisaoIA = tempoAtual + 240;
        const r = Math.random();
        if (dist > 320) {
            if (cpu.podeEspecial && r < 0.35) { soltarEspecial(cena, cpu, projeteis); cpu.acaoAtualIA = 'parado'; }
            else if (!cpu.atacando && r < 0.55) { executarTatsumaki(cena, cpu, jogador, aoAplicarDano); cpu.acaoAtualIA = 'parado'; }
            else cpu.acaoAtualIA = 'avancar';
        } else if (dist > 105) {
            cpu.acaoAtualIA = (r < 0.75) ? 'avancar' : 'recuar';
        } else {
            if (!jogador.body.touching.down && !cpu.atacando && cpu.body.touching.down && r < 0.45) {
                executarShoryuken(cena, cpu, jogador, aoAplicarDano); cpu.acaoAtualIA = 'parado';
            } else if (jogador.atacando && r < 0.6) {
                cpu.acaoAtualIA = 'recuar';
            } else if (!cpu.atacando && r < 0.45) {
                executarGolpe(cena, cpu, jogador, 'soco', aoAplicarDano); cpu.acaoAtualIA = 'parado';
            } else if (!cpu.atacando && r < 0.8) {
                executarGolpe(cena, cpu, jogador, 'chute', aoAplicarDano); cpu.acaoAtualIA = 'parado';
            } else {
                cpu.acaoAtualIA = 'recuar';
            }
        }
    }

    if (!cpu.atacando) {
        if (cpu.agachado) cpu.body.setVelocityX(0);
        else if (cpu.acaoAtualIA === 'avancar') cpu.body.setVelocityX(200 * cpu.direcao);
        else if (cpu.acaoAtualIA === 'recuar') { cpu.body.setVelocityX(-180 * cpu.direcao); cpu.defendendo = true; }
        else cpu.body.setVelocityX(0);
    }
}

function executarGolpe(cena, atacante, alvo, tipo, aoAplicarDano) {
    atacante.atacando = true;
    const ehChute = (tipo === 'chute');
    const golpe = cena.add.rectangle(atacante.x + ((ehChute ? 65 : 48) * atacante.direcao), ehChute ? atacante.y + 15 : atacante.y - 15, ehChute ? 62 : 48, 20, ehChute ? 0xff9f43 : 0xf1c40f);
    cena.physics.add.existing(golpe);
    golpe.body.setAllowGravity(false);
    cena.physics.add.overlap(golpe, alvo, () => {
        if (!golpe.jaAcertou) { golpe.jaAcertou = true; aoAplicarDano(cena, alvo, ehChute ? 14 : 9, atacante.direcao); }
    });
    cena.time.delayedCall(ehChute ? 230 : 150, () => { golpe.destroy(); atacante.atacando = false; });
}

function executarShoryuken(cena, atacante, alvo, aoAplicarDano) {
    atacante.atacando = true;
    atacante.agachado = false;
    atacante.body.setVelocityY(-560);
    atacante.body.setVelocityX(140 * atacante.direcao);

    const aura = cena.add.rectangle(atacante.x + (32 * atacante.direcao), atacante.y - 10, 40, 95, 0xff4757, 0.9);
    cena.physics.add.existing(aura);
    aura.body.setAllowGravity(false);

    const seguir = cena.time.addEvent({
        delay: 16, repeat: 18,
        callback: () => { if (aura.active) aura.setPosition(atacante.x + (32 * atacante.direcao), atacante.y - 10); }
    });

    cena.physics.add.overlap(aura, alvo, () => {
        if (!aura.jaAcertou) {
            aura.jaAcertou = true;
            alvo.body.setVelocityY(-380);
            aoAplicarDano(cena, alvo, 22, atacante.direcao);
        }
    });

    cena.time.delayedCall(320, () => { seguir.remove(); aura.destroy(); atacante.atacando = false; });
}

function executarTatsumaki(cena, atacante, alvo, aoAplicarDano) {
    atacante.atacando = true;
    atacante.agachado = false;
    atacante.body.setVelocityY(-180);
    atacante.body.setVelocityX(380 * atacante.direcao);

    const furacao = cena.add.rectangle(atacante.x, atacante.y - 5, 95, 35, 0x9b59b6, 0.85);
    cena.physics.add.existing(furacao);
    furacao.body.setAllowGravity(false);

    const girar = cena.time.addEvent({
        delay: 25, repeat: 16,
        callback: () => {
            if (furacao.active) {
                furacao.setPosition(atacante.x, atacante.y - 5);
                furacao.scaleX = (furacao.scaleX === 1) ? -1 : 1; // Efeito visual de giro
            }
        }
    });

    cena.physics.add.overlap(furacao, alvo, () => {
        if (!furacao.jaAcertou) {
            furacao.jaAcertou = true;
            aoAplicarDano(cena, alvo, 18, atacante.direcao);
        }
    });

    cena.time.delayedCall(420, () => {
        girar.remove();
        furacao.destroy();
        if (atacante.active) atacante.body.setVelocityX(0);
        atacante.atacando = false;
    });
}

function soltarEspecial(cena, atacante, projeteis) {
    atacante.podeEspecial = false;
    atacante.agachado = false;
    const bola = cena.add.circle(atacante.x + (40 * atacante.direcao), atacante.y - 15, 14, 0x00ffff);
    projeteis.add(bola);
    bola.dono = atacante; bola.direcao = atacante.direcao;
    bola.body.setVelocityX(460 * atacante.direcao);
    cena.time.delayedCall(1200, () => { atacante.podeEspecial = true; });
}
