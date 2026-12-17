const $ = (selector) => document.querySelector(selector);
const CLASS_FILES = {
  cleric: "./data/cleric.json",
  wizard: "./data/wizard.json"
};
const CLASS_LABELS = { cleric: "Clérigo", wizard: "Mago" };

let classRecords = {};
let currentClassId = "wizard";
let selectedSpecializationId = null;
let activeTab = "classes";

const esc = (value) => String(value ?? "").replace(/[&<>"]/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"
}[char]));

const list = (values) => Array.isArray(values) ? values.map(esc).join(", ") : esc(values);

function specializationsOf(data) {
  return data.domains || data.traditions || [];
}

function currentClass() {
  return classRecords[currentClassId];
}

function currentSpecialization() {
  const data = currentClass();
  return specializationsOf(data).find((entry) => entry.id === selectedSpecializationId) || specializationsOf(data)[0];
}

async function init() {
  try {
    const entries = await Promise.all(Object.entries(CLASS_FILES).map(async ([id, url]) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Falha ao carregar " + url + ": HTTP " + response.status);
      return [id, await response.json()];
    }));
    classRecords = Object.fromEntries(entries);
    render();
  } catch (error) {
    $("#content").innerHTML = '<div class="notice">Não foi possível carregar as bibliotecas de classes. Atualize a página e tente novamente.</div>';
    console.error(error);
  }
}

function render() {
  const root = $("#content");
  root.innerHTML = "";
  const tabs = document.createElement("div");
  tabs.className = "tabs";
  tabs.setAttribute("role", "tablist");
  tabs.innerHTML =
    '<button class="tab" data-tab="classes" aria-selected="true">⚔️ Classes e subclasses</button>' +
    '<button class="tab" data-tab="races" aria-selected="false">🧝 Raças e sub-raças</button>';
  root.append(tabs);

  tabs.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      activeTab = button.dataset.tab;
      tabs.querySelectorAll("button").forEach((tab) => {
        tab.setAttribute("aria-selected", String(tab === button));
      });
      $("#workarea").innerHTML = activeTab === "classes"
        ? classView()
        : '<section class="panel"><h2>Raças e sub-raças</h2><p>Esta seção ficará separada das classes. O catálogo racial será desenvolvido depois da revisão das classes.</p></section>';
      if (activeTab === "classes") wireClass();
    });
  });

  root.insertAdjacentHTML("beforeend", '<div id="workarea">' + classView() + "</div>");
  wireClass();
}

function classView() {
  const data = currentClass();
  const specializationList = specializationsOf(data);
  if (!specializationList.some((entry) => entry.id === selectedSpecializationId)) {
    selectedSpecializationId = specializationList[0]?.id || null;
  }
  const spell = data.spellcasting;
  const skill = data.skillChoices || { count: 0, options: [] };

  return (
    '<section class="panel class-picker">' +
      '<div class="eyebrow">Biblioteca de classes</div>' +
      '<div class="controls">' +
        '<label>Escolha a classe<select id="class-select">' +
          Object.entries(CLASS_LABELS).map(([id, name]) =>
            '<option value="' + id + '" ' + (id === currentClassId ? "selected" : "") + '>' + name + '</option>'
          ).join("") +
        '</select></label>' +
        '<div class="class-source"><b>Fonte da classe</b><span>' + esc(data.source) + ' · Regras de 2014</span></div>' +
      '</div>' +
      '<h2>' + esc(data.name) + '</h2>' +
      '<p>' + esc(data.summary) + '</p>' +
      '<div class="summary">' +
        '<div class="stat"><b>Dado de vida</b><span>' + esc(data.hitDie) + '</span></div>' +
        '<div class="stat"><b>Atributo de conjuração</b><span>' + esc(spell?.ability || "—") + '</span></div>' +
        '<div class="stat"><b>Testes de resistência</b><span>' + list(data.savingThrows || []) + '</span></div>' +
        '<div class="stat"><b>Subclasse escolhida no</b><span>Nível ' + esc(specializationList[0]?.selectionLevel || 1) + '</span></div>' +
      '</div>' +
    '</section>' +

    '<section class="panel">' +
      '<h3>Características básicas da classe</h3>' +
      '<div class="info-grid">' +
        '<div><b>Proficiência em armaduras</b><p>' + (data.armorProficiencies?.length ? list(data.armorProficiencies) : "Nenhuma") + '</p></div>' +
        '<div><b>Proficiência em armas</b><p>' + list(data.weaponProficiencies || []) + '</p></div>' +
        '<div><b>Perícias</b><p>Escolha ' + esc(skill.count) + ': ' + list(skill.options) + '.</p></div>' +
        '<div><b>Ferramentas</b><p>' + (data.toolProficiencies?.length ? list(data.toolProficiencies) : "Nenhuma") + '</p></div>' +
      '</div>' +
      '<p><b>Pontos de vida:</b> ' + esc(data.hitPoints || "Consulte o dado de vida e o modificador de Constituição.") + '</p>' +
      (data.startingEquipment?.length ? '<details><summary>Equipamento inicial</summary><ul>' + data.startingEquipment.map((item) => '<li>' + esc(item) + '</li>').join("") + '</ul></details>' : '') +
      (spell ? '<details open><summary>Como funciona a conjuração</summary>' +
        (spell.prepared ? '<p><b>Preparação:</b> ' + esc(spell.prepared) + '</p>' : '') +
        (spell.spellbook ? '<p><b>Grimório:</b> ' + esc(spell.spellbook) + '</p>' : '') +
        (spell.saveDc ? '<p><b>CD de resistência:</b> ' + esc(spell.saveDc) + '</p>' : '') +
        (spell.attackBonus ? '<p><b>Ataque mágico:</b> ' + esc(spell.attackBonus) + '</p>' : '') +
        (spell.preparationTime ? '<p><b>Tempo para preparar:</b> ' + esc(spell.preparationTime) + '</p>' : '') +
        (spell.recovery ? '<p><b>Recuperação:</b> ' + esc(spell.recovery) + '</p>' : '') +
        (spell.ritual ? '<p><b>Rituais:</b> ' + esc(spell.ritual) + '</p>' : '') +
        (spell.focus ? '<p><b>Foco:</b> ' + esc(spell.focus) + '</p>' : '') +
        (spell.notes ? '<p class="muted">' + esc(spell.notes) + '</p>' : '') +
      '</details>' : '') +
    '</section>' +

    '<section class="panel">' +
      '<h3>' + (data.domains ? "Escolha o Domínio Divino" : "Escolha a Tradição Arcana") + '</h3>' +
      '<p>' + (data.domains
        ? "O Clérigo escolhe seu Domínio no 1º nível. Cada domínio concede magias sempre preparadas e características próprias."
        : "O Mago escolhe sua Tradição Arcana no 2º nível. Cada tradição concede características nos níveis 2, 6, 10 e 14.") + '</p>' +
      '<div class="domain-grid" id="specializations">' +
        specializationList.map((entry) =>
          '<button class="domain-card" data-specialization="' + esc(entry.id) + '">' +
            '<strong>' + esc(entry.name) + '</strong>' +
            '<small>' + esc(entry.source) + '</small>' +
            (entry.restricted ? '<span class="restricted-label">Opção sujeita à aprovação do Mestre</span>' : '') +
          '</button>'
        ).join("") +
      '</div>' +
    '</section>' +

    '<section class="panel">' +
      '<div class="controls">' +
        '<label>Nível de ' + esc(data.name) + '<select id="level">' +
          Array.from({ length: 20 }, (_, index) =>
            '<option value="' + (index + 1) + '" ' + (index === 19 ? "selected" : "") + '>' + (index + 1) + 'º nível</option>'
          ).join("") +
        '</select></label>' +
        '<label>Visualização<select id="viewmode">' +
          '<option value="all">Todas as características até este nível</option>' +
          '<option value="current">Somente características novas deste nível</option>' +
        '</select></label>' +
      '</div>' +
      '<div class="levelbar"><span class="level" id="levelnum">20</span><input id="levelrange" type="range" min="1" max="20" value="20"><span class="muted">Nível selecionado</span></div>' +
    '</section>' +
    '<div id="details"></div>'
  );
}

function wireClass() {
  $("#class-select").addEventListener("change", () => {
    currentClassId = $("#class-select").value;
    selectedSpecializationId = specializationsOf(currentClass())[0]?.id || null;
    $("#workarea").innerHTML = classView();
    wireClass();
  });

  document.querySelectorAll(".domain-card").forEach((button) => {
    button.addEventListener("click", () => {
      selectedSpecializationId = button.dataset.specialization;
      document.querySelectorAll(".domain-card").forEach((card) => {
        card.classList.toggle("active", card === button);
      });
      drawDetails();
    });
  });

  $("#level").addEventListener("change", () => {
    $("#levelrange").value = $("#level").value;
    $("#levelnum").textContent = $("#level").value;
    drawDetails();
  });
  $("#levelrange").addEventListener("input", () => {
    $("#level").value = $("#levelrange").value;
    $("#levelnum").textContent = $("#levelrange").value;
    drawDetails();
  });
  $("#viewmode").addEventListener("change", drawDetails);

  const first = currentSpecialization();
  if (first) {
    document.querySelector('[data-specialization="' + first.id + '"]')?.classList.add("active");
  }
  drawDetails();
}

function formatSlots(slots) {
  if (Array.isArray(slots)) {
    return slots.map((count, index) => count + " espaço(s) de " + (index + 1) + "º círculo").join(" · ");
  }
  if (slots && typeof slots === "object") {
    return Object.entries(slots).map(([circle, count]) => count + " espaço(s) de " + circle + "º círculo").join(" · ");
  }
  return "Nenhum espaço de magia";
}

function featureCard(feature) {
  const fields = [
    ["Ativação", feature.activation],
    ["Alcance", feature.range],
    ["Área", feature.area],
    ["Alvo", feature.target],
    ["Teste de resistência", feature.save],
    ["Dano", feature.damage],
    ["Cura", feature.healing],
    ["Pontos de vida temporários", feature.temporaryHP],
    ["Bônus na jogada", feature.attackBonus],
    ["Bônus aplicado", feature.bonus],
    ["Usos", feature.uses],
    ["Recuperação", feature.recovery],
    ["Duração", feature.duration],
    ["Resistência", feature.resistance],
    ["Foco", feature.focus],
    ["Progressão", feature.scaling]
  ].filter((entry) => entry[1]);

  return (
    '<article class="feature">' +
      '<div class="meta">Nível ' + esc(feature.level) + '</div>' +
      '<h4>' + esc(feature.name) + '</h4>' +
      '<p>' + esc(feature.description) + '</p>' +
      (fields.length ? '<div class="mechanics">' + fields.map((entry) =>
        '<div class="mechanic"><b>' + esc(entry[0]) + '</b><span>' + esc(entry[1]) + '</span></div>'
      ).join("") + '</div>' : '') +
      (feature.thresholds ? '<div class="threshold-table"><b>Limites por nível</b><table><thead><tr><th>Nível</th><th>Limite</th></tr></thead><tbody>' + feature.thresholds.map((row) =>
        '<tr><td>' + esc(row.clericLevel || row.level) + '</td><td>' + esc(row.challengeRating || row.value) + '</td></tr>'
      ).join("") + '</tbody></table></div>' : '') +
      (feature.notes ? '<p class="feature-note"><b>Detalhe importante:</b> ' + esc(feature.notes) + '</p>' : '') +
    '</article>'
  );
}

function drawDetails() {
  const data = currentClass();
  const specialization = currentSpecialization();
  if (!specialization) return;

  const level = Number($("#level").value);
  const mode = $("#viewmode").value;
  const show = (feature) => mode === "all" ? feature.level <= level : feature.level === level;
  const classFeatures = (data.coreFeatures || []).filter(show);
  const specializationFeatures = (specialization.features || []).filter(show);
  const progression = data.progression[level - 1];
  const slots = formatSlots(progression.slots);
  const specializationSpells = (specialization.spells || []).filter((entry) => (entry.clericLevel || entry.level) <= level);

  $("#levelnum").textContent = level;
  $("#details").innerHTML =
    '<section class="panel">' +
      '<div class="eyebrow">Progressão · nível ' + level + '</div>' +
      '<h2>' + esc(specialization.name) + '</h2>' +
      '<p>' + esc(specialization.style || "") + '</p>' +
      '<div class="summary">' +
        '<div class="stat"><b>Bônus de proficiência</b><span>+' + progression.profBonus + '</span></div>' +
        '<div class="stat"><b>Truques conhecidos</b><span>' + progression.cantrips + '</span></div>' +
        '<div class="stat wide-stat"><b>Espaços de magia</b><span>' + esc(slots) + '</span></div>' +
        '<div class="stat"><b>Fonte da subclasse</b><span>' + esc(specialization.source) + '</span></div>' +
      '</div>' +
      (progression.features?.length ? '<div class="progress-features"><b>Marcos deste nível:</b><p>' + list(progression.features) + '</p></div>' : '') +
      (specialization.restricted ? '<p class="notice">Esta opção é apresentada como opção especial de Mestre. Confirme a permissão antes de escolhê-la para um personagem jogador.</p>' : '') +
    '</section>' +

    '<section class="panel">' +
      '<h3>Características da classe ' + esc(data.name) + '</h3>' +
      (classFeatures.length ? classFeatures.map(featureCard).join("") : '<p class="muted">Nenhuma característica nova da classe-base é adquirida exatamente neste nível; consulte os marcos de progressão acima.</p>') +
    '</section>' +

    '<section class="panel">' +
      '<h3>Características de ' + esc(specialization.name) + '</h3>' +
      (specializationFeatures.length ? specializationFeatures.map(featureCard).join("") : '<p class="muted">Nenhuma característica nova desta subclasse é adquirida exatamente neste nível.</p>') +
    '</section>' +

    (specializationSpells.length ? '<section class="panel"><h3>Magias do domínio sempre preparadas</h3>' +
      '<p>Estas magias ficam sempre preparadas a partir do nível indicado e não contam no limite de magias preparadas pela classe.</p>' +
      specializationSpells.map((entry) =>
        '<div class="spellgroup"><b>Nível ' + esc(entry.clericLevel || entry.level) + ' · ' + esc(entry.circle || "") + 'º círculo</b><p>' + list(entry.spells) + '</p></div>'
      ).join("") +
    '</section>' : '') +
    '<p class="muted">Descrições explicativas em linguagem própria, baseadas nas regras de D&D 5e 2014. As magias serão detalhadas no Grimório.</p>';
}

init();
