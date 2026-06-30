# Contexto do Projeto

Este projeto e uma primeira versao jogavel desktop de um jogo de pesca com mecanica central inspirada em Ganancia/Farkle.

## Foco atual

Validar apenas a mecanica principal do Game:

- arremessar peixes;
- selecionar capturas validas;
- acumular pontos temporarios no cesto;
- decidir entre guardar captura ou arriscar;
- perder o cesto quando o cardume escapa;
- bater uma meta de fase ou perder ao acabar os turnos.

Nao trabalhar agora com assets finais, loja, cartas, chefes, save, sons ou polimento pesado.

## Fluxo futuro estudado

O projeto deve caminhar futuramente por aproximadamente seis telas:

1. Menu.
2. Breadcrumbs/paths/levels.
3. Game.
4. Resultado.
5. Loja.
6. Retorno para breadcrumbs/paths/levels.

O ciclo futuro esperado e: levels -> game -> resultado -> loja -> levels.

## Decisoes atuais

- Formato: web local desktop com Vite e JavaScript puro.
- Escopo desta etapa: uma fase jogavel.
- Meta da fase: 600 pontos.
- Turnos: 3.
- Peixes por arremesso inicial: 5.
- Faces dos peixes: 1 a 6.
- Documento original de produto preservado em `docs/mvp_ganancia_de_pesca.md`.
