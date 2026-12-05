# Amigo Secreto — Família Matulos

Site simples e divertido para o sorteio de Amigo Secreto da **Família Matulos**, com roleta animada e proteção anti-curiosos.

## Funcionalidades

- **Página inicial da Família Matulos** com logótipo personalizado e mensagem de boas-vindas.
- **Link único sem base de dados**: o sorteio vai codificado e ofuscado no próprio URL (`?s=...`).
- **Garantia matemática**: ninguém se calha a si próprio (`assignment[i] !== i`) e todos recebem 1 prenda.
- **Roleta interativa**: exclui o nome de quem está a jogar e gira até ao par sorteado.
- **Bloqueio anti-curiosos no browser**: após confirmar quem é, o utilizador não consegue trocar para outro nome nesse browser.

## Comandos locais

```bash
npm install
npm run dev
npm test
npm run build
```
