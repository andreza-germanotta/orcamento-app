# 💰 Controle Orçamentário Boticário

Bem-vindo ao repositório do **Controle Orçamentário**, um web app desenvolvido sob medida para gerenciar, prever e consolidar o orçamento de compras da franquia, separado pelos canais **Loja (Física)** e **VD (Venda Direta)**.

Esta ferramenta substitui controles pesados em Excel por uma interface rápida, baseada na web e sincronizada na nuvem em tempo real.

---

## 🚀 Tecnologias Utilizadas

- **Front-end:** Vanilla JavaScript (ES6+), HTML5 e CSS3. A escolha de não utilizar frameworks complexos garante carregamento instantâneo, portabilidade absoluta e facilidade de manutenção.
- **Banco de Dados (BaaS):** Firebase Realtime Database. Toda digitação e salvamento sincroniza na nuvem quase que instantaneamente.
- **Integração:** Exportação amigável para a área de transferência, pronta para "Colar Especial" no Google Sheets/Excel financeiro.

---

## 🧠 Lógica de Negócios Avançada

O grande diferencial deste app é o seu "motor" de cálculos orçamentários, feito para imitar a vida real do varejo.

### 1. Sistema de *Rollover* (Sobras de Caixa)
Se o canal Loja ou VD gastar *menos* do que o planejado na Semana 1, a ferramenta não perde esse dinheiro. O saldo não gasto (Leftover) é distribuído automaticamente (spread) para aumentar o limite de compras das semanas seguintes.

### 2. Pedidos Regulares vs. Pedidos Especiais
- **Reposição Regular:** Consome do orçamento natural daquela semana.
- **Pedidos Especiais / Antecipações (Ex: Dia das Mães):** Usa a **Regra de Amortização 20/80**. Como um pedido de lançamento costuma ser muito caro e estouraria a semana, o algoritmo aloca 20% do impacto na semana atual e dilui os 80% restantes como um "desconto" no orçamento das próximas semanas. Isso evita falsos cenários de "orçamento estourado".

### 3. Visão Dinâmica (Previsão vs. Real Faturado)
O fechamento de compras possui um intervalo de tempo entre o pedido ser feito e a nota fiscal/boleto chegar. Por isso, o sistema acompanha duas métricas essenciais lado a lado:
- **Previsão de Pedido:** O valor estimado que o comprador planejou e inseriu no sistema.
- **Real Faturado:** O valor que a Boticário efetivamente faturou na nota.
**A Mágica:** Enquanto o *Real Faturado* estiver zerado, o sistema usa a *Previsão* para projetar o orçamento restante. No momento em que o *Real Faturado* é preenchido, ele toma a prioridade no cálculo, e qualquer diferença (para cima ou para baixo) recalcula os limites das semanas seguintes imediatamente.

### 4. Calendário Comercial (A 5ª Semana Opcional)
No varejo, alguns meses possuem 4 semanas fiscais e outros possuem 5. 
- O sistema divide o Orçamento Planejado automaticamente nas **4 primeiras semanas**.
- A **5ª Semana** existe, mas é **opcional e oculta por padrão** para não poluir a tela. Ela só é ativada dinamicamente caso o usuário aloque manualmente algum orçamento nela, registre um pedido específico para a 5ª semana ou insira valores de Previsão/Faturado nela.

### 5. Integração Rápida e Controle de Erros
- **Exportação para Excel/Google Sheets:** O sistema possui botões de exportação tanto na visão mensal quanto na anual. Eles geram um resumo dos dados formatado em colunas (usando tabulação) e o copiam diretamente para a área de transferência. Basta abrir uma planilha do Excel ou Google Sheets e pressionar `Ctrl+V` (Colar Especial), dispensando a necessidade de baixar e importar arquivos CSV manualmente para relatórios ao setor financeiro.
- **Resetar Mês:** Caso a configuração inicial daquele mês tenha ficado muito incorreta ou se necessite de uma página em branco, o botão "Resetar Mês" deleta com segurança os registros pontuais do mês ativo no Firebase, reiniciando o planejamento do zero sem afetar o histórico consolidado do ano.

### 6. Colaboração Multi-usuário em Tempo Real
Como a aplicação utiliza o Firebase Realtime Database como base, as alterações não precisam ser salvas manualmente.
- **Atualização Instantânea:** Se o gerente estiver visualizando o painel de compras e a equipe financeira lançar um "Real Faturado" de outro computador, os números e gráficos se atualizam "magicamente" na tela do gerente no mesmo instante.
- **Notificações:** O código possui uma lógica inteligente que detecta quem realizou a modificação. Se uma alteração for feita por terceiros, o sistema levanta um *Toast* (alerta na tela) com a mensagem *"Atualizado por outro usuário"*, mantendo a equipe totalmente sincronizada sem conflitos de versão.

---

## 📊 Estrutura das Abas

1. **Visão Mensal:** 
   - Definição do orçamento base (teto de gastos).
   - Inserção das notas e acompanhamento via barra de progresso.
   - Detalhamento semana a semana.
2. **Consolidado do Ano:**
   - Agrupa automaticamente os meses que já foram fechados.
   - Mostra o saldo acumulado anual por canal (Loja e VD).
   - Conta com exportação limpa e tabulada.

---

## 🛠️ Como Instalar e Rodar Localmente

Por ser Vanilla JS, rodar este projeto é o mais simples possível:

### 1. Download
Faça o clone do repositório:
```bash
git clone https://github.com/SEU_USUARIO/orcamento-app.git
```

### 2. Configurar o Firebase
Abra o arquivo `app.js` e localize a variável `firebaseConfig`.
Substitua as strings (ex: `SUA_API_KEY_AQUI`) pelos dados do seu próprio projeto Firebase Realtime Database.

### 3. Executar
Você não precisa de Node.js ou npm. Basta usar qualquer servidor estático ou até mesmo abrir o arquivo diretamente:
- Se usar o VS Code, instale a extensão **Live Server** e clique em "Go Live" no `index.html`.
- Ou, instale um servidor global via terminal:
  ```bash
  npx serve .
  ```
- O app estará rodando em `http://localhost:3000`.

---
*Desenvolvido com foco na eficiência da operação de retaguarda de franquias O Boticário.*
