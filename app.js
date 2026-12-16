const $ = (selector) => document.querySelector(selector);
let cleric = null;
let selectedDomain = null;
let activeTab = "classes";

const esc = (value) => String(value ?? "").replace(/[&<>"]/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"
}[char]));

const list = (values) => Array.isArray(values) ? values.map(esc).join(", ") : esc(values);

async function init() {
  try {
    const response = await fetch("./data/cleric.json");
    if (!response.ok) throw new Error("HTTP " + response.status);
    cleric = await response.json();
    render();
  } catch (error) {
    $("#content").innerHTML = '<div class="notice">Não foi possível carregar o cadastro do Clérigo. Atualize a página e tente novamente.</div>';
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
        : '<section class="panel"><h2>Raças e sub-raças</h2><p>Esta aba ficará separada das classes. O catálogo racial será preenchido depois da revisão das classes.</p></section>';
      if (activeTab === "classes") wireClass();
    });
  });

  root.insertAdjacentHTML("beforeend", '<div id="workarea">' + classView() + "</div>");
  wireClass();
}

function classView() {
  const skillChoices = cleric.skillChoices;
  const spells = cleric.spellcasting;
  return (
    '<section class="panel">' +
      '<div class="eyebrow">Biblioteca de classes · classe 01</div>' +
      '<h2>Clérigo</h2>' +
      '<p>' + esc(cleric.summary) + '</p>' +
      '<div class="summary">' +
        '<div class="stat"><b>Dado de vida</b><span>' + esc(cleric.hitDie) + '</span></div>' +
        '<div class="stat"><b>Atributo de conjuração</b><span>' + esc(spells.ability) + '</span></div>' +
        '<div class="stat"><b>Testes de resistência</b><span>' + list(cleric.savingThrows) + '</span></div>' +
        '<div class="stat"><b>Subclasse</b><span>Domínio Divino no nível 1</span></div>' +
      '</div>' +
      '<p class="source">Fonte da classe: ' + esc(cleric.source) + ' · Regras de 2014</p>' +
    '</section>' +

    '<section class="panel">' +
      '<h3>Características básicas da classe</h3>' +
      '<div class="info-grid">' +
        '<div><b>Proficiência em armaduras</b><p>' + list(cleric.armorProficiencies) + '</p></div>' +
        '<div><b>Proficiência em armas</b><p>' + list(cleric.weaponProficiencies) + '</p></div>' +
        '<div><b>Perícias</b><p>Escolha ' + esc(skillChoices.count) + ': ' + list(skillChoices.options) + '.</p></div>' +
        '<div><b>Ferramentas</b><p>' + (cleric.toolProficiencies.length ? list(cleric.toolProficiencies) : "Nenhuma proficiência em ferramentas concedida pela classe.") + '</p></div>' +
      '</div>' +
      '<details><summary>Equipamento inicial</summary><ul>' + cleric.startingEquipment.map((item) => '<li>' + esc(item) + '</li>').join("") + '</ul></details>' +
      '<details><summary>Como funciona a conjuração</summary>' +
        '<p>' + esc(spells.prepared) + '</p>' +
        '<p><b>CD de resistência:</b> ' + esc(spells.saveDc) + '</p>' +
        '<p><b>Modificador de ataque mágico:</b> ' + esc(spells.attackBonus) + '</p>' +
        '<p><b>Preparação:</b> ' + esc(spells.preparationTime) + '</p>' +
        '<p><b>Recuperação:</b> ' + esc(spells.recovery) + '</p>' +
        '<p><b>Rituais:</b> ' + esc(spells.ritual) + '</p>' +
        '<p><b>Foco:</b> ' + esc(spells.focus) + '</p>' +
        '<p class="muted">' + esc(spells.notes) + '</p>' +
      '</details>' +
    '</section>' +

    '<section class="panel">' +
      '<h3>Escolha o Domínio Divino</h3>' +
      '<p>O Clérigo escolhe sua subclasse no 1º nível. Cada domínio oferece magias sempre preparadas e características nos níveis indicados.</p>' +
      '<div class="domain-grid" id="domains">' +
        cleric.domains.map((domain) =>
          '<button class="domain-card" data-domain="' + esc(domain.id) + '">' +
            '<strong>' + esc(domain.name) + '</strong>' +
            '<small>' + esc(domain.source) + '</small>' +
            (domain.restricted ? '<span class="restricted-label">Opção sujeita à aprovação do Mestre</span>' : '') +
          '</button>'
        ).join("") +
      '</div>' +
    '</section>' +

    '<section class="panel">' +
      '<div class="controls">' +
        '<label>Nível do Clérigo<select id="level">' +
          Array.from({ length: 20 }, (_, index) =>
            '<option value="' + (index + 1) + '" ' + (index === 19 ? "selected" : "") + '>' + (index + 1) + 'º nível</option>'
          ).join("") +
        '</select></label>' +
        '<label>Visualização<select id="viewmode">' +
          '<option value="all">Todas as características adquiridas até o nível</option>' +
          '<option value="current">Somente características novas deste nível</option>' +
        '</select></label>' +
      '</div>' +
      '<div class="levelbar"><span class="level" id="levelnum">20</span><input id="levelrange" type="range" min="1" max="20" value="20"><span class="muted">Nível selecionado</span></div>' +
    '</section>' +
    '<div id="details"></div>'
  );
}

function wireClass() {
  document.querySelectorAll(".domain-card").forEach((button) => {
    button.addEventListener("click", () => {
      selectedDomain = cleric.domains.find((domain) => domain.id === button.dataset.domain);
      document.querySelectorAll(".domain-card").forEach((card) => card.classList.toggle("active", card === button));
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

  selectedDomain = cleric.domains.find((domain) => domain.id === "knowledge") || cleric.domains[0];
  document.querySelector('[data-domain="' + selectedDomain.id + '"]')?.classList.add("active");
  drawDetails();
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
      (feature.thresholds ? '<div class="threshold-table"><b>Limites por nível</b><table><thead><tr><th>Nível de Clérigo</th><th>ND máximo</th></tr></thead><tbody>' + feature.thresholds.map((row) => '<tr><td>' + esc(row.clericLevel) + '</td><td>' + esc(row.challengeRating) + '</td></tr>').join("") + '</tbody></table></div>' : '') +
      (feature.notes ? '<p class="feature-note"><b>Detalhe importante:</b> ' + esc(feature.notes) + '</p>' : '') +
    '</article>'
  );
}

function drawDetails() {
  if (!selectedDomain) return;
  const level = Number($("#level").value);
  const mode = $("#viewmode").value;
  const show = (feature) => mode === "all" ? feature.level <= level : feature.level === level;
  const classFeatures = cleric.coreFeatures.filter(show);
  const domainFeatures = selectedDomain.features.filter(show);
  const progression = cleric.progression[level - 1];
  const slots = progression.slots.map((count, index) => count + ' espaço(s) de ' + (index + 1) + 'º círculo').join(" · ");
  const domainSpells = selectedDomain.spells.filter((entry) => entry.clericLevel <= level);

  $("#levelnum").textContent = level;
  $("#details").innerHTML =
    '<section class="panel">' +
      '<div class="eyebrow">Progressão do personagem · nível ' + level + '</div>' +
      '<h2>' + esc(selectedDomain.name) + '</h2>' +
      '<p>' + esc(selectedDomain.style || "") + '</p>' +
      '<div class="summary">' +
        '<div class="stat"><b>Bônus de proficiência</b><span>+' + progression.profBonus + '</span></div>' +
        '<div class="stat"><b>Truques conhecidos</b><span>' + progression.cantrips + '</span></div>' +
        '<div class="stat wide-stat"><b>Espaços de magia</b><span>' + esc(slots) + '</span></div>' +
        '<div class="stat"><b>Fonte do domínio</b><span>' + esc(selectedDomain.source) + '</span></div>' +
      '</div>' +
      '<div class="progress-features"><b>Marcos da progressão neste nível:</b><p>' + list(progression.features) + '</p></div>' +
      (selectedDomain.restricted ? '<p class="notice">O Domínio da Morte aparece no Guia do Mestre de 2014 como opção voltada especialmente a antagonistas e personagens sob orientação do Mestre. Confirme a permissão antes de escolhê-lo para um personagem jogador.</p>' : '') +
    '</section>' +

    '<section class="panel">' +
      '<h3>Características da classe Clérigo</h3>' +
      (classFeatures.length ? classFeatures.map(featureCard).join("") : '<p class="muted">Nenhuma característica nova da classe-base é adquirida exatamente neste nível; a progressão de truques, espaços e bônus continua indicada acima.</p>') +
    '</section>' +

    '<section class="panel">' +
      '<h3>Características de ' + esc(selectedDomain.name) + '</h3>' +
      (domainFeatures.length ? domainFeatures.map(featureCard).join("") : '<p class="muted">Nenhuma característica nova deste domínio é adquirida exatamente neste nível.</p>') +
    '</section>' +

    '<section class="panel">' +
      '<h3>Magias do domínio sempre preparadas</h3>' +
      '<p>Estas magias ficam sempre preparadas quando você alcança o nível indicado e não contam no limite de magias que prepara pela classe.</p>' +
      (domainSpells.length ? domainSpells.map((entry) =>
        '<div class="spellgroup"><b>Clérigo nível ' + entry.clericLevel + ' · ' + entry.circle + 'º círculo</b><p>' + list(entry.spells) + '</p></div>'
      ).join("") : '<p class="muted">Nenhuma magia de domínio é concedida antes do 1º nível de Clérigo.</p>') +
    '</section>' +
    '<p class="muted">As descrições são explicações em linguagem própria baseadas nas regras de D&D 5e 2014. O texto integral das magias ficará no Grimório.</p>';
}

init();
