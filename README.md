# Registro de acionamentos

Formulário para celular (registro factual de cada acionamento de anestesiologista) e painel com os dados agregados.
O site é estático (GitHub Pages) e grava numa Planilha Google por meio de um Google Apps Script.

| Arquivo | O que é |
| --- | --- |
| `index.html`, `app.js` | Formulário público (qualquer pessoa com o link) |
| `painel.html`, `painel.js` | Painel, protegido por chave |
| `config.js` | URL do Apps Script e listas de opções (hospitais, setores etc.) |
| `style.css` | Visual comum aos dois |
| `apps-script/Code.gs` | Backend que grava na planilha e entrega os dados ao painel |

## Instalação (cerca de 10 minutos)

### 1. Planilha e Apps Script

1. Crie uma Planilha Google nova (ex.: "Registro de acionamentos").
2. Na planilha: **Extensões > Apps Script**. Apague o conteúdo de `Código.gs` e cole todo o `apps-script/Code.gs`. Salve.
3. Em **Configurações do projeto** (ícone de engrenagem), defina o fuso horário como **(GMT-03:00) Recife**.
4. No editor, selecione a função **`configurar`** e clique em **Executar**. Autorize o acesso à sua conta quando pedido.
   No **Registro de execução** aparece a **chave do painel**. Guarde-a (ela também fica em Configurações do projeto > Propriedades do script > `PAINEL_CHAVE`).
5. **Implantar > Nova implantação** > tipo **App da Web**:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
6. Copie a **URL do app da Web** (termina em `/exec`).

> Ao alterar o `Code.gs` depois, use **Implantar > Gerenciar implantações > editar > Nova versão** para manter a mesma URL.

### 2. Site

1. Em `config.js`, troque `COLE_AQUI_A_URL_DO_APPS_SCRIPT` pela URL `/exec`.
2. Confira as listas (principalmente `hospitais`). Elas aparecem na ordem em que estão no arquivo.
3. No GitHub: **Settings > Pages > Deploy from a branch > `main` / root**. Em 1 a 2 minutos o site fica em
   `https://<usuario>.github.io/registro-acionamentos/` (formulário) e `.../painel.html` (painel).

> No plano gratuito do GitHub, o Pages só funciona em repositório **público**. O código não contém dados nem a chave do painel;
> a URL do Apps Script fica visível, mas ela já é pública por natureza (o formulário é aberto a quem tiver o link).

## Como funciona

- **Envio rápido:** data e hora já vêm preenchidas; o último hospital e o nome/CRM ficam salvos no aparelho.
- **Sem internet:** o registro fica guardado no aparelho e é enviado sozinho quando a conexão volta. Reenvios não duplicam (cada envio tem um ID).
- **Protocolo:** cada registro recebe um código (ex.: `AC-261214-3F9A`), que aparece para quem registrou.
- **Proteções:** campo-armadilha contra robôs, limite de envios por minuto, textos que começam com `=`, `+`, `-` ou `@` não viram fórmula, chave longa para o painel.
- **Campos calculados na planilha:** dia da semana, hora e turno (diurno 7h-19h / noturno / fim de semana).

## LGPD e cuidados

- O formulário **não pede nenhum dado de paciente** e avisa para não escrever nome, iniciais ou prontuário nas observações.
- Também não pede nomes de colegas de outros grupos: o objetivo é documentar **como** os acionamentos acontecem, nunca montar listas de pessoas.
- O único dado pessoal é o nome/CRM de quem registra, **opcional**.
- Acesso aos dados: só quem tem acesso à planilha ou a chave do painel.
- Recomenda-se revisar o texto de aviso do formulário com o jurídico antes da divulgação.

## Migração para a conta do SIMEPE ou do escritório (sem acesso do autor)

1. Na conta da instituição, repita a instalação (planilha nova + Apps Script + implantação). A planilha passa a pertencer à instituição.
2. Para levar os registros já feitos: copie as linhas da aba `Registros` antigas para a nova (mesmas colunas).
3. Gere uma chave nova (função `trocarChaveDoPainel`) e entregue só às pessoas designadas.
4. Transfira o repositório (GitHub > Settings > Transfer) ou faça um fork na conta da instituição, e troque a URL em `config.js`.
5. Na conta antiga: **arquive a implantação** do Apps Script (Gerenciar implantações > Arquivar) e **apague a planilha antiga**, para que ninguém de fora do grupo designado mantenha acesso.
6. Na planilha nova, compartilhe só com e-mails designados; nunca "qualquer pessoa com o link".
