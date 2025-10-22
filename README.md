# Calculadora (Electron + JavaScript)

Calculadora com **cara de aplicativo** (janela própria), feita em **Electron** + **JavaScript** puro.

## 🚀 Como rodar

1. Instale o Node.js LTS (18+).
2. Dentro da pasta do projeto, rode:

```bash
npm install
npm run dev
# ou: npm start
```

Isso abrirá a janela do app.

## 📦 Gerar instalador (opcional)

Para empacotar (Windows, Linux, macOS), rode:

```bash
npm run package
```

O `electron-builder` vai criar os binários/instaladores na pasta `dist/`.
(Em algumas plataformas, pode ser necessário configurar certificados/assinaturas para builds finais.)

## 🧠 Recursos

- Operações básicas: `+ − × ÷`.
- Percentual `%`.
- Teclado físico suportado (0-9, +, -, *, /, Enter, Backspace, Delete, .).
- Histórico com persistência em `localStorage`.
- Interface moderna com design de "app".

## 📁 Estrutura

```
calculadora-app/
├─ main.js        # Processo principal do Electron
├─ preload.js     # Bridge segura para o renderer
├─ index.html     # UI
├─ styles.css     # Estilos
├─ renderer.js    # Lógica da calculadora
├─ package.json   # Scripts e dependências
└─ icon.png       # Ícone do app (placeholder)
```

## 📝 Observações

- O Electron usa HTML/CSS/JS para renderizar a interface, mas tudo roda em uma **janela de aplicativo**, sem navegador.
- Caso deseje uma versão **mobile** nativa, recomendo usar **React Native**. Posso te entregar uma versão RN também.
