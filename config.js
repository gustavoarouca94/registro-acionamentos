// Configuração do registro de acionamentos.
// Depois de publicar o Apps Script, cole aqui a URL do app da Web (termina em /exec).
window.REGISTRO_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbwDL7NJbkSOKge6qEE5XzWsG4DHgo4MMlxYZ3n-KbdGe8OoHB7VAzUoubnVNQp1prOc/exec",

  // Listas fechadas do formulário. Ajuste à vontade: o backend aceita "Outro" com texto livre.
  hospitais: [
    "Hospital Esperança Recife",
    "Hospital Esperança Olinda",
    "Hospital São Marcos",
    "Hospital Memorial São José",
    "Hospital Memorial Star",
    "Outro"
  ],
  setores: [
    "Centro cirúrgico",
    "Centro obstétrico",
    "Hemodinâmica",
    "Imagem",
    "Endoscopia",
    "UTI / Emergência",
    "Outro"
  ],
  especialidades: [
    "Cirurgia do aparelho digestivo",
    "Cirurgia geral",
    "Obstetrícia",
    "Ginecologia",
    "Ortopedia",
    "Neurocirurgia",
    "Cirurgia cardíaca",
    "Cardiologia intervencionista",
    "Cirurgia vascular",
    "Urologia",
    "Otorrinolaringologia",
    "Cirurgia plástica",
    "Cirurgia torácica",
    "Cirurgia pediátrica",
    "Oftalmologia",
    "Bucomaxilofacial",
    "Coloproctologia",
    "Mastologia",
    "Endoscopia / Gastroenterologia",
    "Radiologia / Imagem",
    "Outra"
  ],
  carater: ["Eletiva", "Urgência", "Emergência"],
  quemAcionou: [
    "Cirurgião / obstetra, diretamente",
    "Equipe do hospital (enfermagem, coordenação, central)",
    "Anestesista da equipe do hospital",
    "Outro"
  ],
  motivos: [
    "Anestesista da equipe do hospital ausente ou indisponível",
    "Anestesista da equipe do hospital ocupado em outro procedimento",
    "Procedimentos simultâneos (mais demanda que anestesistas)",
    "Anestesista da equipe do hospital chamado e não compareceu",
    "Escolha do cirurgião desde o início",
    "Procedimento de maior complexidade",
    "Outro"
  ],
  orientacaoCirurgiao: ["Sim", "Não", "Não sei / não perguntei"],
  atendimento: [
    "Sim, realizei o atendimento",
    "Não: procedimento cancelado ou adiado",
    "Não: outro anestesista assumiu",
    "Não: não pude atender"
  ],
  convenios: [
    "SulAmérica", "Bradesco Saúde", "Unimed", "Amil", "Hapvida / NotreDame",
    "Cassi", "Geap", "Camed", "Outra autogestão", "Particular", "SUS", "Outro", "Não sei"
  ]
};
