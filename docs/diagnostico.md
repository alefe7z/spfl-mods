# Diagnóstico da instalação

| Pacote | Conteúdo relevante verificado |
| --- | --- |
| `data_s2627.cpk` | Contém `Competition.bin`, `CompetitionEntry.bin`, `CompetitionKind.bin` e `CompetitionRegulation.bin`. |
| `data_s26271.cpk` | Contém tabelas de clubes, jogadores e vínculos de elenco. |
| `data_s26272.cpk` | Atualiza clubes, jogadores, vínculos, treinadores e táticas. Seu índice não contém as tabelas de competição. |

O `spFileList.bin` lista os três pacotes na ordem acima. Após descompressão, as tabelas `CompetitionEntry.bin` e `CompetitionRegulation.bin` do primeiro pacote têm os mesmos tamanhos registrados no log do Sider 7.3.3.

A tabela `Competition.bin` contém 91 registros e não inclui uma entrada para a Allsvenskan. A tabela de clubes do último pacote contém Malmö FF e IF Elfsborg.

O FL Mod Studio documenta suporte a ligas adicionais na Master League do FL27. A integração com esta instalação ainda precisa ser montada e testada. [Guia de criação de ligas](https://github.com/Matozanato/FootballLife-new-leagues/blob/main/guides/en/make-your-own-leagues.md)
