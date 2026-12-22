# 💰 Sistema Web de Planejamento Orçamentário & Open-to-Buy (OTB) Multicanal

![JavaScript](https://img.shields.io/badge/JavaScript-ES6+_Vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-Realtime_Database-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![HTML5 & CSS3](https://img.shields.io/badge/UI-Glassmorphism_Dark_Mode-667EEA?style=for-the-badge&logo=css3&logoColor=white)
![Retail Analytics](https://img.shields.io/badge/Planejamento-Open--to--Buy_(OTB)-00C853?style=for-the-badge)

Aplicação web analítica e colaborativa para **planejamento financeiro de compras, controle de verba semanal (*Open-to-Buy*) e conciliação entre Previsão de Pedidos e Real Faturado** em operações de varejo multicanal (**Canal Loja Física** e **Canal Venda Direta**). Substitui planilhas financeiras propensas a erros de fórmula por um motor determinístico de recálculo orçamentário sincronizado em tempo real.

---

## 🖥️ Preview da Aplicação

### Visão Mensal — Orçamento, Projeção Dinâmica, Rollover & Pedidos
![Visão Mensal do Controle Orçamentário](./docs/screenshots/visao-mensal.png)

### Visão Consolidada Anual — Acompanhamento Acumulado por Mês e Canal
![Consolidado Anual por Mês e Canal](./docs/screenshots/consolidado-anual.png)

---

## 🏗️ Fluxo do Motor de Cálculo Orçamentário (Regras de Negócio)

```mermaid
flowchart TD
    PLAN["Orçamento Mensal Planejado (Canal Loja + Canal VD)"] --> CAL{"Calendário Fiscal: 4 ou 5 Semanas?"}
    CAL -->|"Padrão (4 Semanas)"| BASE["Cota Semanal Base (25% / semana)"]
    CAL -->|"5ª Semana Ativa"| BASE5["Cota Semanal Base (20% / semana)"]

    BASE & BASE5 --> ESP["Motor de Amortização 20/80 (Pedidos Especiais / Campanhas)"]
    ESP -->|"20% na semana do pedido + 80% diluído nas semanas abertas"| AJU["Orçamento Semanal Ajustado"]

    AJU --> ROLL["Motor de Rollover Dinâmico (Previsão vs. Real Faturado)"]
    ROLL -->|"Semana fechada com sobra/estouro redistribui saldo às semanas futuras"| PROJ["Projeção de Fechamento Mensal & Consolidado Anual"]
    PROJ --> EXP["Exportação Tabulada (TSV) para Google Sheets / BI Financeiro"]
```

---

## 🧠 Algoritmos Financeiros & Diferenciais Técnicos

1. **Motor de *Rollover* Automático (Redistribuição Dinâmica de Saldo):**
   - Enquanto uma semana comercial está aberta, o sistema projeta o consumo com base nos pedidos planejados. Assim que o valor **Real Faturado** (Nota Fiscal) é lançado, a semana é travada e qualquer economia ou excesso (`leftover`) é automaticamente rateado entre as semanas restantes do mês (`getRollovers`), mantendo o teto mensal íntegro.
2. **Regra de Amortização `20/80` para Pedidos Especiais e Antecipações Sazonais:**
   - Lançamentos ou compras antecipadas de campanha distorceriam o orçamento de uma única semana. O algoritmo aloca **20% do impacto** na semana do pedido e dilui os **80% restantes** proporcionalmente apenas entre as semanas ainda abertas do mês (`getSemanasOrcAjustadas`).
3. **Calendário Comercial Flexível (5ª Semana Fiscal Sob Demanda):**
   - Suporta meses comerciais de 4 ou 5 semanas com reequilíbrio automático das cotas semanais e preservação dos rateios de pedidos especiais.
4. **Colaboração Multi-usuário em Tempo Real + Persistência Local Resiliente:**
   - Sincronização instantânea via **Firebase Realtime Database** com proteção contra sobrescrita durante digitação ativa e notificações *Toast* quando outro analista atualiza dados remotamente.
   - Conta com **fallback automático em `localStorage` com massa de demonstração pré-carregada**, permitindo testar 100% dos cálculos localmente sem configuração prévia de nuvem.
5. **Integração Direta com Planilhas Financeiras (Zero-Friction TSV Export):**
   - Gera relatórios mensais e anuais formatados com tabulação nativa para colagem direta (`Ctrl+V`) no **Google Sheets** ou **Microsoft Excel**.

---

## ⚡ Como Executar Localmente (Zero Dependências de Build)

Por ser construído em **Vanilla JavaScript (ES6+)** puro com arquitetura limpa e sem frameworks pesados, o projeto roda instantaneamente em qualquer servidor estático — já iniciando em **Modo Demonstração Local** com 3 meses de dados fictícios preenchidos:

```bash
# 1. Clone o repositório
git clone https://github.com/andreza-germanotta/orcamento-app.git
cd orcamento-app

# 2. Suba qualquer servidor HTTP estático (Python ou Node)
npx serve .
# ou: python3 -m http.server 3000
```

Abra `http://localhost:3000` no navegador para interagir com os cálculos de Rollover, adicionar Pedidos Especiais 20/80, ativar a 5ª Semana e alternar para a aba **Consolidado do Ano**.

### Conectando ao Firebase Realtime Database (Produção)
Edite o objeto `firebaseConfig` no topo do arquivo [`app.js`](./app.js) com as chaves do seu projeto Firebase. O sistema detectará automaticamente a configuração e alternará do `localStorage` para sincronização multi-usuário em nuvem.

---

## 📂 Estrutura do Repositório

```text
orcamento-app/
├── docs/screenshots/          # Capturas reais das visões Mensal e Consolidado Anual
├── index.html                 # Estrutura semântica das abas Mensal, Semanal e Anual
├── styles.css                 # Design System Dark Mode / Glassmorphism responsivo
├── app.js                     # Motor de cálculos OTB (Rollover, 20/80), estado e sync Firebase/Local
├── firebase.json              # Configuração pronta para deploy no Firebase Hosting
└── README.md
```
