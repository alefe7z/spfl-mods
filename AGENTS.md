# Instruções para agentes neste repositório

Este repositório acompanha mods para SP Football Life 2027 (SPFL27). Leia o [README](README.md) e o [diagnóstico da instalação](docs/diagnostico.md) antes de retomar a Allsvenskan. Use as instruções abaixo também para outros mods, conforme o tipo de alteração solicitado.

## Investigar e implementar

1. Identifique a versão do FL27, a mudança desejada e o modo de jogo em que ela deve funcionar. Para alterações em mods existentes, inspecione primeiro a configuração ativa e uma amostra funcional fornecida pelo usuário.
2. Trabalhe em uma cópia. Cruze o índice dos CPKs e o `spFileList.bin` com as raízes LiveCPK do `sider.ini` e os arquivos observados no `sider.log`. Confirme qual versão de cada tabela ou asset o jogo usa antes de editar.
3. Preserve os caminhos internos, a capitalização e os IDs existentes. Confirme novos IDs, formatos e referências no banco ou na documentação da ferramenta. Para kits, faces, estádios, placares e afins, confira o mapa do módulo correspondente e use uma amostra funcional para validar os assets.
4. Prefira um pacote reversível via Sider e LiveCPK quando o formato permitir. Preserve a ordem, os comentários e as chaves repetidas como `cpk.root` e `lua.module` ao editar o `sider.ini`. Faça backup antes de alterar a configuração ou os saves da instalação de teste.
5. Gere executáveis do FL Mod Studio, para Windows ou Linux, somente quando o usuário pedir.
6. Mantenha no GitHub a documentação e os scripts próprios. Guarde CPKs, executáveis, saves, logs brutos e outros arquivos da instalação fora do controle de versão. Revise os arquivos preparados para commit antes de publicar.

## Retomar a Allsvenskan

- Adicione a Allsvenskan como primeira divisão sueca independente na Master League, preservando as ligas atuais. Use o [guia do FL Mod Studio](https://github.com/Matozanato/FootballLife-new-leagues/blob/main/guides/en/make-your-own-leagues.md) para montar um projeto baseado no FL27.
- As tabelas de competições verificadas vêm do `data_s2627.cpk`. A atualização `data_s26272.cpk` contém as tabelas de clubes e elencos mais recentes entre os pacotes analisados. O banco já inclui Malmö FF e IF Elfsborg. Confirme seus IDs e reaproveite os registros correspondentes quando integrar os elencos.
- O próximo insumo é um pacote individual da Allsvenskan ou a base NewLife Europa compatível com FL27. Confira a temporada e a lista de clubes antes de importar. A entrada `CUSTOM_LEAGUE` foi observada no banco, mas seu funcionamento como liga nacional na Master League segue sem validação.
- A documentação atual registra o diagnóstico inicial. Ainda falta gerar e testar um pacote instalável.

## Validar e registrar

- Antes do teste no jogo, confira os caminhos, os conflitos de arquivos, a unicidade dos IDs e as referências entre competições, clubes e elencos.
- Para a Allsvenskan, use uma nova carreira de teste. Confira se a Suécia e a Allsvenskan aparecem na seleção, se todos os clubes da temporada estão presentes, se o calendário é gerado e se as ligas originais continuam disponíveis. Jogue uma partida, salve e reabra a carreira.
- Na entrega, registre as versões usadas, como instalar e remover a alteração, o que foi verificado nos arquivos e o que foi efetivamente testado no jogo. Se o FL27 não estiver disponível no ambiente, documente o teste pendente.
