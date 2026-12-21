const $ = (selector) => document.querySelector(selector);
const CLASS_FILES = {
  cleric: "./data/cleric.json",
  wizard: "./data/wizard.json",
  warlock: "./data/warlock.json",
  rogue: "./data/rogue.json",
  druid: "./data/druid.json",
  bard: "./data/bard.json",
  barbarian: "./data/barbarian.json",
  fighter: "./data/fighter.json",
  monk: "./data/monk.json",
  paladin: "./data/paladin.json",
  ranger: "./data/ranger.json",
  sorcerer: "./data/sorcerer.json",
  artificer: "./data/artificer.json"
};
const CLASS_LABELS = { cleric: "Clérigo", wizard: "Mago", warlock: "Bruxo", rogue: "Ladino", druid: "Druida", bard: "Bardo", barbarian: "Bárbaro", fighter: "Guerreiro", monk: "Monge", paladin: "Paladino", ranger: "Patrulheiro", sorcerer: "Feiticeiro", artificer: "Artífice" };

let classRecords = {};
let raceRecords = { races: [] };
let currentClassId = "warlock";
let selectedSpecializationId = null;
let currentRaceId = "elf";
let selectedSubraceId = null;
let selectedRaceVariantId = null;
let activeTab = "classes";
let classSearchTerm = "";
let raceSearchTerm = "";
let classSearchOpen = false;
let raceSearchOpen = false;

const esc = (value) => String(value ?? "").replace(/[&<>"]/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"
}[char]));

const list = (values) => Array.isArray(values) ? values.map(esc).join(", ") : esc(values);

function specializationsOf(data) {
  return data.patrons || data.traditions || data.domains || data.archetypes || data.circles || data.colleges || data.paths || data.oaths || data.origins || data.specialists || [];
}
function currentClass() { return classRecords[currentClassId]; }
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
    const raceResponse = await fetch("./data/races.json");
    if (!raceResponse.ok) throw new Error("Falha ao carregar ./data/races.json: HTTP " + raceResponse.status);
    raceRecords = await raceResponse.json();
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
      tabs.querySelectorAll(".tab").forEach((tab) => tab.setAttribute("aria-selected", String(tab === button)));
      $("#workarea").innerHTML = activeTab === "classes" ? classCatalogView() : raceView();
      if (activeTab === "classes") wireClassCatalog();
      else wireRaces();
    });
  });
  root.insertAdjacentHTML("beforeend", '<div id="workarea">' + classCatalogView() + "</div>");
  wireClassCatalog();
}

function normalizeSearchText(value) {
  return String(value || "").toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function classPickerOptions(query="") {
  const q=normalizeSearchText(query.trim());
  return Object.entries(CLASS_LABELS).filter(([id,label]) => {
    const record=classRecords[id] || {};
    return !q || normalizeSearchText([id,label,record.name,record.summary].filter(Boolean).join(" ")).includes(q);
  }).map(([id,label])=>({value:id,label,meta:"Dado de vida "+(classRecords[id]?.hitDie || "—")}));
}

function racePickerOptions(query="") {
  const q=normalizeSearchText(query.trim());
  const matches=[];
  const add=(value,label,meta)=>matches.push({value,label,meta});
  for(const race of (raceRecords.races || [])){
    const familyText=normalizeSearchText([race.name,race.id].join(" "));
    if(!q || familyText.includes(q)) add(race.id,race.name,raceSourcesLabel(race));
    for(const sub of race.subraces || []){
      const subText=normalizeSearchText([sub.name,sub.id,race.name].join(" "));
      if(q && subText.includes(q)) add(race.id+"::"+sub.id,sub.name+" — "+race.name,"Sub-raça · "+raceSourceLabel(sub.source || race.source));
    }
    for(const variant of race.variants || []){
      const variantText=normalizeSearchText([variant.name,variant.id,race.name].join(" "));
      if(q && variantText.includes(q)) add(race.id+"::variant::"+variant.id,variant.name+" — "+race.name,"Variante · "+raceSourceLabel(variant.source || race.source));
    }
  }
  return matches;
}

function fillPicker(select,options,placeholder) {
  if(!select) return;
  const current=select.value;
  select.innerHTML='<option value="">'+esc(placeholder)+'</option>'+
    options.map(item=>'<option value="'+esc(item.value)+'">'+esc(item.label)+'</option>').join("");
  if(options.some(item=>item.value===current)) select.value=current;
}

function raceById(id) {
  return (raceRecords.races || []).find(race => race.id === id);
}

function raceSourceLabel(source) {
  return String(source || raceRecords.sourceLabel || "").replace("Player's Handbook (2014)", "Livro do Jogador (2014)").replace("Volo's Guide to Monsters (2016)", "Guia de Volo para Monstros (2016)").replace("Mordenkainen's Tome of Foes (2018)", "Tomo de Inimigos de Mordenkainen (2018)").replace("Eberron: Rising from the Last War (2019)", "Eberron: Ascensão da Última Guerra (2019)");
}

function raceSourcesLabel(item) {
  const sources = [item?.source, ...(item?.additionalSources || [])].filter(Boolean);
  return [...new Set(sources.map(raceSourceLabel))].join(" · ") || raceSourceLabel("");
}

function raceAbilityNames(bonuses) {
  const names = {strength:"Força",dexterity:"Destreza",constitution:"Constituição",intelligence:"Inteligência",wisdom:"Sabedoria",charisma:"Carisma"};
  return Object.entries(bonuses || {}).map(([ability,value]) => "+"+value+" em "+(names[ability] || ability)).join(" · ");
}

const RACE_ICONS = {
  dwarf:"⛏️", elf:"🧝", halfling:"🍀", human:"👤", dragonborn:"🐉",
  gnome:"🧙", "half-elf":"🌙", "half-orc":"🗡️", tiefling:"😈",
  aasimar:"🌟", bugbear:"🐻", firbolg:"🌳", goblin:"👺", hobgoblin:"⚔️",
  kenku:"🐦‍⬛", kobold:"🦎", lizardfolk:"🐊", orc:"👹", tabaxi:"🐈",
  triton:"🌊", "yuan-ti":"🐍", gith:"🌀", changeling:"🎭",
  kalashtar:"🧠", shifter:"🐺", warforged:"🤖"
};

function raceCatalogView() {
  return '<section class="panel catalog-panel catalog-landing">' +
    '<div class="eyebrow">Biblioteca de raças</div>' +
    '<h2>Raças e sub-raças</h2>' +
    '<label class="selector-label">Selecionar raça<select id="race-picker-select"><option value="">Rolar a lista e escolher uma raça...</option>'+
      (raceRecords.races||[]).map(race=>'<option value="'+esc(race.id)+'">'+esc(race.name)+'</option>').join('')+
    '</select></label>' +
    '<div class="catalog-search-launch">' +
      '<span>Ou pesquisar pelo nome</span>' +
      '<button type="button" class="search-icon-button" id="open-race-search" aria-label="Pesquisar raças" title="Pesquisar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 5 5"></path></svg></button>' +
    '</div>' +
    '<div id="race-search-area"></div>' +
    '</section>';
}

function paintRaceResults(query="") {
  const options=racePickerOptions(query);
  fillPicker($("#race-picker-select"),options,"Escolher entre "+options.length+" resultado(s)...");
  const count=$("#race-count");
  if(count) count.textContent=String(options.length)+" opção(ões) para selecionar";
}

function raceView() {
  return raceCatalogView();
}

function wireRaces() {
  const picker=$("#race-picker-select");
  picker?.addEventListener("change",()=>{
    const value=picker.value;
    if(!value) return;
    const parts=value.split("::");
    if(parts[1]==="variant"){
      openRaceDetail(parts[0],null,parts.slice(2).join("::"));
    } else {
      openRaceDetail(parts[0],parts[1] || null,null);
    }
  });
  $("#open-race-search")?.addEventListener("click",()=>{
    if(raceSearchOpen){
      raceSearchOpen=false;
      raceSearchTerm="";
      $("#race-search-area").innerHTML="";
      fillPicker(picker,racePickerOptions(""),"Rolar a lista e escolher uma raça...");
      return;
    }
    raceSearchOpen=true;
    $("#race-search-area").innerHTML=
      '<div class="search-panel-open">'+
        '<div class="search-field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 5 5"></path></svg>'+
        '<input id="race-search" type="search" placeholder="Digite: anão, eladrin, tiefling..." value="'+esc(raceSearchTerm)+'" autocomplete="off">'+
        '<button type="button" class="search-close" id="close-race-search" aria-label="Fechar pesquisa">×</button></div>'+
        '<div class="catalog-count" id="race-count">Pesquise e depois escolha no seletor.</div>'+
      '</div>';
    const search=$("#race-search");
    search.focus();
    paintRaceResults(raceSearchTerm);
    search.addEventListener("input",()=>{
      raceSearchTerm=search.value;
      paintRaceResults(raceSearchTerm);
    });
    $("#close-race-search")?.addEventListener("click",()=>{
      raceSearchOpen=false;
      raceSearchTerm="";
      $("#race-search-area").innerHTML="";
      fillPicker(picker,racePickerOptions(""),"Rolar a lista e escolher uma raça...");
    });
  });
}

function openRaceDetail(id,subraceId=null,variantId=null) {
  if (!raceById(id)) return;
  currentRaceId=id;
  selectedSubraceId=subraceId;
  selectedRaceVariantId=variantId;
  raceSearchOpen=false;
  raceSearchTerm="";
  $("#workarea").innerHTML=
    '<div class="detail-shell"><button type="button" class="back-button" id="race-back">← Voltar à seleção</button><div id="race-details"></div></div>';
  $("#race-back").addEventListener("click",()=>{
    $("#workarea").innerHTML=raceCatalogView();
    wireRaces();
  });
  drawRaceDetails();
}

function raceTraitCard(feature) {
  const detailRows = [
    ["Ativação",feature.activation],["Usos",feature.uses],["Recuperação",feature.recovery],
    ["Dano",feature.damage],["Alcance",feature.range],["CD",feature.save]
  ].filter(row=>row[1]);
  let extra = "";
  if (feature.choice && Array.isArray(feature.choice.options)) {
    const opts = feature.choice.options;
    extra += '<div class="spellgroup"><b>Escolha disponível</b><p>'+
      opts.map(option=>{
        if (typeof option === "string") return esc(option);
        return '<span><b>'+esc(option.name || option.id || "Opção")+'</b>'+
          ((option.damage || option.shape || option.save) ? ' — '+esc([option.damage,option.shape,"Salvaguarda: "+(option.save||"")].filter(Boolean).join(" · ")) : '')+
          '</span>';
      }).join('<br>')+'</p></div>';
  }
  if (feature.choices?.length) {
    extra += feature.choices.map(group=>'<div class="spellgroup"><b>Escolha de '+esc(group.label || "característica")+'</b><p>'+
      (Array.isArray(group.options) ? group.options.map(esc).join(", ") : esc(group.options || "Opção permitida pelo Mestre"))+
      '</p></div>').join("");
  }
  if (feature.spells?.length) {
    extra += '<div class="spellgroup"><b>Magias concedidas pela característica</b><p>'+
      feature.spells.map(spell=>esc(spell.level>=3?'Nível '+spell.level+': ':'')+esc(spell.name)+' — '+esc(spell.uses||"")).join('<br>')+
      '</p></div>';
  }
  if (feature.spellLists?.length) {
    extra += '<div class="spellgroup"><b>Magias da Marca — adicionadas à lista da classe</b><p>'+
      feature.spellLists.map(row=>'círculo '+esc(row.level)+': '+(row.spells||[]).map(esc).join(', ')).join('<br>')+
      '</p><p class="muted">Estas magias são acrescentadas às listas de Conjuração ou Magia de Pacto do personagem; não ficam automaticamente conhecidas ou preparadas.</p></div>';
  }
  return '<article class="feature"><div class="meta">'+esc(raceSourceLabel(feature.source || "Player's Handbook (2014)"))+'</div>'+
    '<h4>'+esc(feature.name)+'</h4><p>'+esc(feature.description)+'</p>'+
    (detailRows.length?'<div class="mechanics">'+detailRows.map(row=>'<div class="mechanic"><b>'+esc(row[0])+'</b><span>'+esc(row[1])+'</span></div>').join('')+'</div>':'')+
    extra+'</article>';
}

function drawRaceDetails() {
  const race = raceById(currentRaceId);
  if (!race) return;
  const subs = race.subraces || [];
  const selectedSubrace = subs.find(item=>item.id===selectedSubraceId) || null;
  const variants = race.variants || [];
  const selectedVariant = variants.find(item=>item.id===selectedRaceVariantId) || null;
  const height = selectedSubrace?.height || race.height || {};
  const bonuses = [];
  const choiceDescription = choice => {
    if (!choice) return "";
    const excluded = choice.exclude?.length ? " (exceto "+choice.exclude.join(", ")+")" : "";
    const options = Array.isArray(choice.options) ? " entre "+choice.options.join(", ") : "";
    return "Escolha "+choice.count+" atributo(s): +"+choice.amount+" em cada"+excluded+options;
  };
  if (selectedVariant?.choiceReplacesBase) {
    if (selectedVariant.abilityBonusesChoice) bonuses.push(choiceDescription(selectedVariant.abilityBonusesChoice));
  } else if (selectedVariant?.abilityBonusesMode === "replace") {
    if (Object.keys(selectedVariant.abilityBonuses || {}).length) bonuses.push(raceAbilityNames(selectedVariant.abilityBonuses));
    if (selectedVariant.abilityBonusesChoice) bonuses.push(choiceDescription(selectedVariant.abilityBonusesChoice));
    if (selectedSubrace?.abilityBonuses) bonuses.push(raceAbilityNames(selectedSubrace.abilityBonuses));
  } else {
    if (Object.keys(race.abilityBonuses || {}).length) bonuses.push(raceAbilityNames(race.abilityBonuses));
    if (race.abilityBonusesChoice) bonuses.push(choiceDescription(race.abilityBonusesChoice));
    if (selectedSubrace?.abilityBonuses) bonuses.push(raceAbilityNames(selectedSubrace.abilityBonuses));
    if (selectedVariant?.abilityBonuses) bonuses.push(raceAbilityNames(selectedVariant.abilityBonuses));
    if (selectedVariant?.abilityBonusesChoice) bonuses.push(choiceDescription(selectedVariant.abilityBonusesChoice));
  }
  const selectedLanguages = selectedVariant?.languagesMode === "replace"
    ? [...new Set(selectedVariant.languages || [])]
    : [...new Set([...(race.languages || []), ...(selectedSubrace?.languages || []), ...(selectedVariant?.languages || [])])];
  const selectedSpeed = selectedVariant?.speed || selectedSubrace?.speed || race.speed || {};
  const heightFormula = height.base ? height.base+' + '+height.modifier : "";
  const maxHeightMetric = height.maximumInches ? (height.maximumInches * 2.54 / 100).toFixed(2).replace(".",",") + " m" : "";
  const maxHeight = height.maximum ? 'Máximo teórico pela tabela: '+height.maximum+(maxHeightMetric?' (~'+maxHeightMetric+')':'') : "";

  const subraceSelector = subs.length
    ? '<label class="selector-label">Sub-raça / linhagem<select id="subrace-select"><option value="">Nenhuma — ver apenas a raça base</option>'+
      subs.map(item=>'<option value="'+esc(item.id)+'" '+(selectedSubraceId===item.id?'selected':'')+'>'+esc(item.name)+'</option>').join('')+
      '</select></label>' : '';
  const variantSelector = variants.length
    ? '<label class="selector-label">Variante / Marca Dracônica<select id="variant-select"><option value="">Nenhuma variante</option>'+
      variants.map(item=>'<option value="'+esc(item.id)+'" '+(selectedRaceVariantId===item.id?'selected':'')+'>'+esc(item.name)+(item.optional?' · Opcional':'')+'</option>').join('')+
      '</select></label>' : '';

  let html =
    '<section class="panel race-overview">'+
      '<div class="eyebrow">'+esc(raceSourcesLabel(race))+'</div>'+
      '<h2>'+esc(race.name)+(selectedSubrace?' — '+esc(selectedSubrace.name):'')+(selectedVariant?' · '+esc(selectedVariant.name):'')+'</h2>'+
      '<p>'+esc(race.summary)+'</p>'+
      (selectedSubrace?'<div class="progress-features"><b>O que esta sub-raça acrescenta:</b><p>'+esc(selectedSubrace.summary)+'</p></div>':'')+
      (selectedVariant?'<div class="progress-features"><b>Sobre a variante selecionada:</b><p>'+esc(selectedVariant.summary)+'</p></div>':'')+
      (subraceSelector || variantSelector ? '<div class="race-selectors">'+subraceSelector+variantSelector+'</div>' : '')+
      '<div class="summary">'+
        '<div class="stat"><b>Idade adulta</b><span>'+esc((selectedSubrace?.age || race.age)?.maturity || "Não especificada")+'</span></div>'+
        '<div class="stat"><b>Longevidade</b><span>'+esc((selectedSubrace?.age || race.age)?.lifespan || "Não especificada")+'</span></div>'+
        '<div class="stat"><b>Altura típica</b><span>'+esc(height.typical || race.height?.typical || "Variável")+'</span></div>'+
        '<div class="stat"><b>Altura por rolagem</b><span>'+esc(heightFormula || "Não especificada")+(maxHeight?' · '+esc(maxHeight):'')+'</span></div>'+
        '<div class="stat"><b>Tamanho</b><span>'+esc(race.size)+'</span></div>'+
        '<div class="stat"><b>Deslocamento</b><span>'+esc((selectedSpeed.meters || "—"))+' m</span></div>'+
        (selectedSpeed.swimMeters ? '<div class="stat"><b>Deslocamento de natação</b><span>'+esc(selectedSpeed.swimMeters)+' m</span></div>' : '')+
        '<div class="stat wide-stat"><b>Aumento de atributos</b><span>'+esc(bonuses.join(" · ") || "Sem aumento fixo nesta opção")+'</span></div>'+
        '<div class="stat wide-stat"><b>Idiomas</b><span>'+esc(selectedLanguages.join(", ") || "Variam conforme a origem")+'</span></div>'+
      '</div>'+
      (height.note?'<p class="muted">'+esc(height.note)+'</p>':'')+
    '</section>';

  html += '<section class="panel appearance-panel"><div class="eyebrow">Descrição física</div><h3>Aparência e traços físicos</h3>'+
    '<p>'+esc(race.appearance || "O livro não estabelece uma aparência física única para esta raça.")+'</p>'+
    (selectedSubrace?.appearance?'<div class="appearance-sub"><b>Variação desta sub-raça</b><p>'+esc(selectedSubrace.appearance)+'</p></div>':'')+
    (selectedVariant?.appearance?'<div class="appearance-sub"><b>Traços visuais da variante</b><p>'+esc(selectedVariant.appearance)+'</p></div>':'')+
    (raceRecords.appearanceNote?'<p class="muted appearance-note">'+esc(raceRecords.appearanceNote)+'</p>':'')+
    '</section>';

  const visibleRaceTraits = selectedVariant?.replacesAllTraits
    ? []
    : (race.traits || []).filter(feature => !(selectedVariant?.replacesTraitIds || []).includes(feature.id));
  html += '<section class="panel"><h3>Características raciais de '+esc(race.name)+'</h3>'+
    (visibleRaceTraits.length ? visibleRaceTraits.map(raceTraitCard).join('') : '<p class="muted">Nenhuma característica mecânica básica adicional nesta entrada.</p>')+
    '</section>';
  if (selectedSubrace) {
    html += '<section class="panel"><h3>Características de '+esc(selectedSubrace.name)+'</h3>'+
      (selectedSubrace.traits?.length ? selectedSubrace.traits.map(raceTraitCard).join('') : '<p class="muted">Esta opção não acrescenta outras características mecânicas além das listadas acima.</p>')+
      '</section>';
  } else if (subs.length) {
    html += '<section class="panel compact-hint"><p>Escolha uma sub-raça no seletor acima para ver seus aumentos de atributos, aparência específica e características adicionais. A raça base continua valendo.</p></section>';
  }
  if (selectedVariant) {
    html += '<section class="panel"><h3>Características de '+esc(selectedVariant.name)+'</h3>'+
      (selectedVariant.traits?.length ? selectedVariant.traits.map(raceTraitCard).join('') : '<p class="muted">Esta variante não acrescenta outras características mecânicas.</p>')+
      '</section>';
  }
  if (race.variants?.length && !selectedVariant) {
    html += '<section class="panel compact-hint"><p>Há variantes ou Marcas Dracônicas opcionais para esta raça. Selecione uma no campo acima para consultar suas regras.</p></section>';
  }
  html += '<p class="muted">'+esc(raceRecords.heightMethod || '')+'</p>';
  $("#race-details").innerHTML = html;

  $("#subrace-select")?.addEventListener("change", () => {
    selectedSubraceId = $("#subrace-select").value || null;
    drawRaceDetails();
  });
  $("#variant-select")?.addEventListener("change", () => {
    selectedRaceVariantId = $("#variant-select").value || null;
    drawRaceDetails();
  });
}

function classCatalogView() {
  return '<section class="panel catalog-panel catalog-landing">' +
    '<div class="eyebrow">Biblioteca de classes</div>' +
    '<h2>Classes e subclasses</h2>' +
    '<label class="selector-label">Selecionar classe<select id="class-picker-select"><option value="">Rolar a lista e escolher uma classe...</option>'+
      Object.entries(CLASS_LABELS).map(([id,label])=>'<option value="'+esc(id)+'">'+esc(label)+'</option>').join('')+
    '</select></label>' +
    '<div class="catalog-search-launch">' +
      '<span>Ou pesquisar pelo nome</span>' +
      '<button type="button" class="search-icon-button" id="open-class-search" aria-label="Pesquisar classes" title="Pesquisar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 5 5"></path></svg></button>' +
    '</div>' +
    '<div id="class-search-area"></div>' +
    '</section>';
}

function paintClassResults(query="") {
  const options=classPickerOptions(query);
  fillPicker($("#class-picker-select"),options,"Escolher entre "+options.length+" resultado(s)...");
  const count=$("#class-count");
  if(count) count.textContent=String(options.length)+" classe(s) para selecionar";
}

function wireClassCatalog() {
  const picker=$("#class-picker-select");
  picker?.addEventListener("change",()=>{
    if(picker.value) openClassDetail(picker.value);
  });
  $("#open-class-search")?.addEventListener("click",()=>{
    if(classSearchOpen){
      classSearchOpen=false;
      classSearchTerm="";
      $("#class-search-area").innerHTML="";
      fillPicker(picker,classPickerOptions(""),"Rolar a lista e escolher uma classe...");
      return;
    }
    classSearchOpen=true;
    $("#class-search-area").innerHTML=
      '<div class="search-panel-open">'+
        '<div class="search-field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 5 5"></path></svg>'+
        '<input id="class-search" type="search" placeholder="Digite: mago, druida, guerreiro..." value="'+esc(classSearchTerm)+'" autocomplete="off">'+
        '<button type="button" class="search-close" id="close-class-search" aria-label="Fechar pesquisa">×</button></div>'+
        '<div class="catalog-count" id="class-count">Pesquise e depois escolha no seletor.</div>'+
      '</div>';
    const search=$("#class-search");
    search.focus();
    paintClassResults(classSearchTerm);
    search.addEventListener("input",()=>{
      classSearchTerm=search.value;
      paintClassResults(classSearchTerm);
    });
    $("#close-class-search")?.addEventListener("click",()=>{
      classSearchOpen=false;
      classSearchTerm="";
      $("#class-search-area").innerHTML="";
      fillPicker(picker,classPickerOptions(""),"Rolar a lista e escolher uma classe...");
    });
  });
}

function openClassDetail(id) {
  if(!classRecords[id]) return;
  currentClassId=id;
  classSearchOpen=false;
  classSearchTerm="";
  selectedSpecializationId=specializationsOf(currentClass())[0]?.id || null;
  $("#workarea").innerHTML=classDetailView();
  wireClass();
}

function backToClassCatalog() {
  classSearchOpen=false;
  classSearchTerm="";
  $("#workarea").innerHTML=classCatalogView();
  wireClassCatalog();
}

function classDetailView() {
  const data = currentClass();
  const specializations = specializationsOf(data);
  if (!specializations.some((entry) => entry.id === selectedSpecializationId)) selectedSpecializationId = specializations[0]?.id || null;
  const spell = data.spellcasting;
  const skill = data.skillChoices || { count: 0, options: [] };
  const isWarlock = data.id === "warlock";

  return (
    '<section class="panel class-picker">' +
      '<button type="button" class="back-button" id="class-back">← Pesquisar classes</button>' +
      '<div class="eyebrow">Página da classe</div>' +
      '<div class="class-source"><b>Fonte da classe</b><span>' + esc(data.source) + ' · Regras de 2014</span></div>' +
      '<h2>' + esc(data.name) + '</h2>' +
      '<p>' + esc(data.summary) + '</p>' +
      '<div class="summary">' +
        '<div class="stat"><b>Dado de vida</b><span>' + esc(data.hitDie) + '</span></div>' +
        '<div class="stat"><b>Atributo de conjuração</b><span>' + esc(spell?.ability || "—") + '</span></div>' +
        '<div class="stat"><b>Testes de resistência</b><span>' + list(data.savingThrows || []) + '</span></div>' +
        '<div class="stat"><b>Subclasse escolhida no</b><span>Nível ' + esc(data.subclassSelectionLevel || specializations[0]?.selectionLevel || 1) + '</span></div>' +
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
        (spell.known ? '<p><b>Magias conhecidas:</b> ' + esc(spell.known) + '</p>' : '') +
        (spell.spellbook ? '<p><b>Grimório:</b> ' + esc(spell.spellbook) + '</p>' : '') +
        (spell.saveDc ? '<p><b>CD de resistência:</b> ' + esc(spell.saveDc) + '</p>' : '') +
        (spell.attackBonus ? '<p><b>Ataque mágico:</b> ' + esc(spell.attackBonus) + '</p>' : '') +
        (spell.recovery ? '<p><b>Recuperação:</b> ' + esc(spell.recovery) + '</p>' : '') +
        (spell.ritual ? '<p><b>Rituais:</b> ' + esc(spell.ritual) + '</p>' : '') +
        (spell.focus ? '<p><b>Foco:</b> ' + esc(spell.focus) + '</p>' : '') +
        (spell.notes ? '<p class="muted">' + esc(spell.notes) + '</p>' : '') +
      '</details>' : '') +
    '</section>' +

    '<section class="panel">' +
      '<h3>' + (data.domains ? "Escolha o Domínio Divino" : data.patrons ? "Escolha o Patrono Sobrenatural" : data.archetypes ? (data.id==="fighter" ? "Escolha um Arquétipo Marcial" : "Escolha um Arquétipo Ladino") : data.circles ? "Escolha o Círculo Druídico" : data.colleges ? "Escolha um Colégio de Bardo" : data.paths ? (data.id==="monk" ? "Escolha a Tradição Monástica" : "Escolha um Caminho Primitivo") : data.oaths ? "Escolha um Juramento Sagrado" : data.specialists ? "Escolha uma Especialização de Artífice" : "Escolha a Tradição Arcana") + '</h3>' +
      '<p>' + (data.domains
        ? "O Clérigo escolhe seu Domínio no 1º nível. Cada domínio concede magias sempre preparadas e características próprias."
        : data.patrons
          ? "O Bruxo escolhe seu Patrono Sobrenatural no 1º nível. O patrono concede características nos níveis 1, 6, 10 e 14."
          : data.archetypes
            ? (data.id==="fighter" ? "O Guerreiro escolhe seu Arquétipo Marcial no 3º nível. Ele concede características nos níveis 3, 7, 10, 15 e 18." : "O Ladino escolhe seu Arquétipo no 3º nível. O arquétipo concede características nos níveis 3, 9, 13 e 17.")
            : data.circles
              ? "O Druida escolhe seu Círculo Druídico no 2º nível. O círculo concede características nos níveis 2, 6, 10 e 14."
              : data.colleges
                ? "O Bardo escolhe seu Colégio no 3º nível. Cada colégio concede características próprias nos níveis 3, 6 e 14."
                : data.paths
                  ? (data.id==="monk" ? "O Monge escolhe sua Tradição Monástica no 3º nível. Ela concede características nos níveis 3, 6, 11 e 17." : "O Bárbaro escolhe seu Caminho Primitivo no 3º nível. O caminho concede características nos níveis 3, 6, 10 e 14.")
                  : data.oaths
                    ? "O Paladino escolhe seu Juramento Sagrado no 3º nível. O juramento concede magias sempre preparadas e características nos níveis 3, 7, 15 e 20."
                    : data.specialists
                      ? "O Artífice escolhe sua Especialização no 3º nível. Alquimista, Armeiro, Artilheiro e Ferreiro de Batalha recebem características nos níveis 3, 5, 9 e 15, além de magias sempre preparadas."
                      : "O Mago escolhe sua Tradição Arcana no 2º nível. Cada tradição concede características nos níveis 2, 6, 10 e 14.") + '</p>' +
      '<label class="selector-label">Especialização<select id="specialization-select">' +
        specializations.map((entry) =>
          '<option value="' + esc(entry.id) + '" ' + (entry.id===selectedSpecializationId?'selected':'') + '>' +
            esc(entry.name) + (entry.optional?' · Opcional':'') + ' — ' + esc(entry.source || data.source) +
          '</option>'
        ).join("") +
      '</select></label>' +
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
  $("#class-back")?.addEventListener("click", backToClassCatalog);
  $("#specialization-select")?.addEventListener("change", () => {
    selectedSpecializationId = $("#specialization-select").value;
    drawDetails();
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
  drawDetails();
}

function formatSlots(slots) {
  if (Array.isArray(slots)) return slots.map((count,index)=>count+" espaço(s) de "+(index+1)+"º círculo").join(" · ");
  if (slots && typeof slots === "object") return Object.entries(slots).map(([circle,count])=>count+" espaço(s) de "+circle+"º círculo").join(" · ");
  return "Nenhum espaço de magia";
}

function featureCard(feature) {
  const fields = [
    ["Ativação",feature.activation],["Alcance",feature.range],["Área",feature.area],["Alvo",feature.target],
    ["Teste de resistência",feature.save],["Dano",feature.damage],["Cura",feature.healing],
    ["Pontos de vida temporários",feature.temporaryHP],["Bônus na jogada",feature.attackBonus],
    ["Bônus aplicado",feature.bonus],["Usos",feature.uses],["Recuperação",feature.recovery],
    ["Duração",feature.duration],["Condição",feature.condition],["Resistência",feature.resistance],["Progressão",feature.scaling]
  ].filter(entry=>entry[1]);
  return '<article class="feature">'+
    '<div class="meta">Nível '+esc(feature.level)+(feature.source?' · '+esc(feature.source):'')+'</div>'+
    '<h4>'+esc(feature.name)+'</h4><p>'+esc(feature.description)+'</p>'+
    (fields.length?'<div class="mechanics">'+fields.map(entry=>'<div class="mechanic"><b>'+esc(entry[0])+'</b><span>'+esc(entry[1])+'</span></div>').join("")+'</div>':'')+
    (feature.notes?'<p class="feature-note"><b>Detalhe importante:</b> '+esc(feature.notes)+'</p>':'')+
  '</article>';
}

function invocationCard(invocation) {
  const labels = [
    ["Nível mínimo",invocation.minWarlockLevel],
    ["Pacto exigido",invocation.pactRequirement],
    ["Pré-requisitos",invocation.prerequisites?.join("; ")],
    ["Ativação",invocation.activation],
    ["Usos",invocation.uses],
    ["Recuperação",invocation.recovery],
    ["Dano",invocation.damage],
    ["Pontos de vida temporários",invocation.temporaryHP],
    ["Bônus",invocation.bonus],
    ["Alcance",invocation.range]
  ].filter(x=>x[1]);
  return '<article class="invocation-card">'+
    '<div class="meta">'+esc(invocation.category||"Invocação")+' · '+esc(invocation.source||"")+'</div>'+
    '<h4>'+esc(invocation.name)+'</h4>'+
    '<p>'+esc(invocation.description)+'</p>'+
    '<div class="mechanics">'+labels.map(x=>'<div class="mechanic"><b>'+esc(x[0])+'</b><span>'+esc(x[1])+'</span></div>').join("")+'</div>'+
  '</article>';
}

function pactBoonCard(boon) {
  const labels = [
    ["Ativação",boon.activation],["Usos",boon.uses],["Recuperação",boon.recovery],
    ["Bônus",boon.bonus],["Alcance",boon.range],["Cura",boon.healing]
  ].filter(x=>x[1]);
  return '<article class="feature pact-feature">'+
    '<div class="meta">'+esc(boon.source)+(boon.optional?' · Opcional':'')+'</div>'+
    '<h4>'+esc(boon.name)+'</h4><p>'+esc(boon.description)+'</p>'+
    (labels.length?'<div class="mechanics">'+labels.map(x=>'<div class="mechanic"><b>'+esc(x[0])+'</b><span>'+esc(x[1])+'</span></div>').join("")+'</div>':'')+
    (boon.notes?'<p class="feature-note">'+esc(boon.notes)+'</p>':'')+
  '</article>';
}

function drawDetails() {
  const data=currentClass();
  const specialization=currentSpecialization();
  if(!specialization)return;
  const level=Number($("#level").value),mode=$("#viewmode").value;
  const show=feature=>mode==="all"?feature.level<=level:feature.level===level;
  const classFeatures=(data.coreFeatures||[]).filter(show);
  const specializationFeatures=(specialization.features||[]).filter(show);
  const progression=data.progression[level-1];
  const slots=formatSlots(progression.slots||progression.pactSlots);
  const isWarlock=data.id==="warlock";
  const isWizard=data.id==="wizard";
  const isRogue=data.id==="rogue";
  const isDruid=data.id==="druid";
  const isBard=data.id==="bard";
  const isBarbarian=data.id==="barbarian";
  const isFighter=data.id==="fighter";
  const isMonk=data.id==="monk";
  const isPaladin=data.id==="paladin";
  const isRanger=data.id==="ranger";
  const isSorcerer=data.id==="sorcerer";
  const isArtificer=data.id==="artificer";
  const spellRows=(specialization.spells||[]).filter(entry=>(entry.clericLevel||entry.level)<=level);
  const invocations=isWarlock?(data.invocations||[]).filter(item=>item.minWarlockLevel<=level):[];
  const pactBoons=isWarlock&&level>=3?(data.pactBoons||[]):[];

  $("#levelnum").textContent=level;
  let stats='<div class="stat"><b>Bônus de proficiência</b><span>+'+progression.profBonus+'</span></div>'+
    '<div class="stat"><b>Fonte da subclasse</b><span>'+esc(specialization.source)+'</span></div>';
  if(isRogue){
    stats+='<div class="stat"><b>Ataque Furtivo</b><span>'+esc(progression.sneakAttack)+'</span></div>'+
      '<div class="stat"><b>Especialização</b><span>'+esc(progression.expertiseCount)+' perícias/ferramentas</span></div>';
  }else if(!isBarbarian&&!isFighter&&!isMonk&&!isPaladin&&!isRanger){
    stats+='<div class="stat"><b>Truques conhecidos</b><span>'+esc(progression.cantrips)+'</span></div>'+
      '<div class="stat wide-stat"><b>Espaços de magia</b><span>'+esc(slots)+'</span></div>';
  }
  if(isBarbarian){
    stats+='<div class="stat"><b>Usos de Fúria</b><span>'+esc(progression.rageUses)+'</span></div>'+
      '<div class="stat"><b>Dano adicional da Fúria</b><span>+'+esc(progression.rageDamage)+'</span></div>'+
      '<div class="stat"><b>Crítico Brutal</b><span>'+(progression.brutalCriticalDice?esc(progression.brutalCriticalDice)+' dado(s) adicional(is)':'Ainda não disponível')+'</span></div>'+
      '<div class="stat"><b>Ataques por ação Atacar</b><span>'+esc(progression.extraAttacks)+'</span></div>'+
      '<div class="stat"><b>Movimento Rápido</b><span>'+esc(progression.fastMovement)+'</span></div>';
  }
  if(isFighter){
    stats+='<div class="stat"><b>Ataques por ação Atacar</b><span>'+esc(progression.extraAttacks)+'</span></div>'+
      '<div class="stat"><b>Usos de Surto de Ação</b><span>'+(progression.actionSurgeUses?esc(progression.actionSurgeUses):'Ainda não disponível')+'</span></div>'+
      '<div class="stat"><b>Usos de Indomável</b><span>'+(progression.indomitableUses?esc(progression.indomitableUses):'Ainda não disponível')+'</span></div>'+
      '<div class="stat"><b>Segundo Fôlego</b><span>1 uso · descanso curto ou longo</span></div>';
  }
  if(isPaladin){
    stats+='<div class="stat"><b>Magias preparadas</b><span>'+esc(progression.preparedSpells)+'</span></div>'+
      '<div class="stat"><b>Reserva de Imposição das Mãos</b><span>'+esc(progression.layOnHandsPool)+' PV</span></div>'+
      '<div class="stat"><b>Usos de Sentido Divino</b><span>'+esc(progression.divineSenseUses)+'</span></div>'+
      '<div class="stat"><b>Canalizar Divindade</b><span>'+(progression.channelDivinityUses?esc(progression.channelDivinityUses)+' uso':'Ainda não disponível')+'</span></div>'+
      '<div class="stat"><b>Destruição Divina</b><span>'+(level>=2?'Gasta espaços de magia ao acertar':'Disponível no nível 2')+'</span></div>'+
      '<div class="stat"><b>Ataques por ação Atacar</b><span>'+esc(progression.extraAttacks)+'</span></div>'+
      '<div class="stat"><b>Toque Purificador</b><span>'+esc(progression.cleansingTouchUses)+'</span></div>';
  }
  if(isSorcerer){
    stats+='<div class="stat"><b>Magias conhecidas</b><span>'+esc(progression.spellsKnown)+'</span></div>'+
      '<div class="stat"><b>Pontos de Feitiçaria</b><span>'+esc(progression.sorceryPoints)+'</span></div>'+
      '<div class="stat"><b>Metamagias conhecidas</b><span>'+(level>=17?4:level>=10?3:level>=3?2:0)+'</span></div>'+
      '<div class="stat"><b>CD para resistir às magias</b><span>8 + proficiência + Carisma</span></div>';
  }
  if(isArtificer){
    stats+='<div class="stat"><b>Magias preparadas</b><span>'+esc(progression.preparedSpells)+'</span></div>'+
      '<div class="stat"><b>Infusões conhecidas</b><span>'+esc(progression.infusionsKnown)+'</span></div>'+
      '<div class="stat"><b>Itens infundidos simultaneamente</b><span>'+esc(progression.infusedItems)+'</span></div>'+
      '<div class="stat"><b>Limite de itens sintonizados</b><span>'+esc(progression.magicItemAttunement)+'</span></div>'+
      '<div class="stat"><b>Usos de Clarão de Genialidade</b><span>'+(level>=7?esc(progression.flashOfGeniusUses):"Disponível no nível 7")+'</span></div>'+
      '<div class="stat"><b>Cargas do Item Armazenador</b><span>'+(level>=11?esc(progression.spellStoringCharges):"Disponível no nível 11")+'</span></div>';
  }
  if(isRanger){
    stats+='<div class="stat"><b>Magias conhecidas</b><span>'+esc(progression.spellsKnown)+'</span></div>'+
      '<div class="stat wide-stat"><b>Espaços de magia</b><span>'+esc(slots)+'</span></div>'+
      '<div class="stat"><b>Atributo de conjuração</b><span>Sabedoria</span></div>'+
      '<div class="stat"><b>CD para resistir às magias</b><span>8 + proficiência + Sabedoria</span></div>'+
      '<div class="stat"><b>Ataques por ação Atacar</b><span>'+esc(progression.extraAttacks)+'</span></div>'+
      '<div class="stat"><b>Inimigos favoritos</b><span>'+esc(progression.favoredEnemyCount)+'</span></div>'+
      '<div class="stat"><b>Terrenos favoritos</b><span>'+esc(progression.favoredTerrainCount)+'</span></div>';
  }
  if(isMonk){
    stats+='<div class="stat"><b>Pontos de Ki</b><span>'+esc(progression.kiPoints)+'</span></div>'+
      '<div class="stat"><b>CD das técnicas</b><span>'+esc(progression.kiSaveDc)+'</span></div>'+
      '<div class="stat"><b>Dado de Artes Marciais</b><span>'+esc(progression.martialArtsDie)+'</span></div>'+
      '<div class="stat"><b>Movimento sem Armadura</b><span>'+esc(progression.unarmoredMovement)+'</span></div>'+
      '<div class="stat"><b>Ataques por ação Atacar</b><span>'+esc(progression.extraAttacks)+'</span></div>';
  }
  if(isWizard)stats+='<div class="stat"><b>Magias no grimório conhecidas</b><span>'+esc(progression.spellsKnown)+'</span></div>';
  if(isBard){
    stats+='<div class="stat"><b>Magias conhecidas</b><span>'+esc(progression.spellsKnown)+'</span></div>'+
      '<div class="stat"><b>Dado de Inspiração</b><span>'+esc(progression.inspirationDie)+'</span></div>'+
      '<div class="stat"><b>Usos de Inspiração</b><span>'+esc(progression.inspirationUses)+'</span></div>'+
      '<div class="stat"><b>Recuperação da Inspiração</b><span>'+esc(progression.inspirationRecovery)+'</span></div>'+
      '<div class="stat"><b>Especialização</b><span>'+esc(progression.expertiseCount)+' perícias</span></div>'+
      '<div class="stat"><b>Canção de Descanso</b><span>'+(progression.songOfRest==="—"?"Ainda não disponível":esc(progression.songOfRest))+'</span></div>'+
      '<div class="stat"><b>Segredos Mágicos da classe</b><span>'+esc(progression.magicalSecretsTotal)+' magias</span></div>';
  }
  if(isDruid){
    const moon=specialization.id==="moon";
    stats+='<div class="stat"><b>Magias preparadas</b><span>'+esc(progression.preparedSpells)+'</span></div>'+
      '<div class="stat"><b>Usos de Forma Selvagem</b><span>'+esc(progression.wildShapeUses)+(level>=2&&level<20?' por descanso curto ou longo':'')+'</span></div>'+
      '<div class="stat"><b>ND máximo da Forma Selvagem</b><span>'+esc(moon?progression.moonWildShapeCR:progression.wildShapeCR)+'</span></div>'+
      '<div class="stat wide-stat"><b>Limites de forma</b><span>'+esc(progression.wildShapeLimits)+'</span></div>'+
      '<div class="stat"><b>Duração da Forma Selvagem</b><span>'+esc(progression.wildShapeDuration)+'</span></div>';
  }
  if(specialization.spellcasting){
    const casting=specialization.spellcasting;
    stats+='<div class="stat"><b>Truques do arquétipo</b><span>'+esc(casting.cantripsByLevel?.[level]||0)+'</span></div>'+
      '<div class="stat"><b>Magias conhecidas</b><span>'+esc(casting.spellsKnownByLevel?.[level]||0)+'</span></div>'+
      '<div class="stat wide-stat"><b>Espaços de magia do arquétipo</b><span>'+esc(formatSlots(casting.slotsByCharacterLevel?.[level]||{}))+'</span></div>';
  }
  if(isWarlock){
    stats+='<div class="stat"><b>Magias conhecidas</b><span>'+esc(progression.spellsKnown)+'</span></div>'+
      '<div class="stat"><b>Invocações conhecidas</b><span>'+esc(progression.invocationsKnown)+'</span></div>'+
      '<div class="stat"><b>Círculo dos espaços de Pacto</b><span>'+esc(progression.slotCircle)+'º</span></div>';
    if(progression.mysticArcanum)stats+='<div class="stat"><b>Arcano Místico</b><span>'+esc(progression.mysticArcanum)+'º círculo</span></div>';
  }
  let content=
    '<section class="panel"><div class="eyebrow">Progressão · nível '+level+'</div>'+
    '<h2>'+esc(specialization.name)+'</h2><p>'+esc(specialization.style||"")+'</p>'+(specialization.notes?'<p class="muted">'+esc(specialization.notes)+'</p>':'')+
    '<div class="summary">'+stats+'</div>'+
    (progression.features?.length?'<div class="progress-features"><b>Marcos deste nível:</b><p>'+list(progression.features)+'</p></div>':'')+
    (specialization.optional?'<p class="notice">'+esc(specialization.optionalNotice||"Esta é uma opção opcional; confirme sua utilização com o Mestre.")+'</p>':'')+
    '</section>'+
    '<section class="panel"><h3>Características da classe '+esc(data.name)+'</h3>'+
    (classFeatures.length?classFeatures.map(featureCard).join(""):'<p class="muted">Nenhuma característica nova da classe-base é adquirida exatamente neste nível; consulte os marcos de progressão acima.</p>')+
    '</section>'+
    '<section class="panel"><h3>Características de '+esc(specialization.name)+'</h3>'+
    (specializationFeatures.length?specializationFeatures.map(featureCard).join(""):'<p class="muted">Nenhuma característica nova desta subclasse é adquirida exatamente neste nível.</p>')+
    '</section>';

  if(specialization.spellcasting && level>=(specialization.selectionLevel||3)){
    const casting=specialization.spellcasting;
    content+='<section class="panel"><h3>Conjuração de '+esc(specialization.name)+'</h3>'+
      '<p>'+esc(casting.description)+'</p>'+
      '<p><b>Atributo de conjuração:</b> '+esc(casting.abilityLabel)+' · <b>CD:</b> '+esc(casting.saveDc)+' · <b>Ataque mágico:</b> '+esc(casting.attackBonus)+'.</p>'+
      '<p><b>Truques conhecidos:</b> '+esc(casting.cantripsByLevel[level])+' · <b>Magias conhecidas:</b> '+esc(casting.spellsKnownByLevel[level])+'</p>'+
      '<p><b>Espaços disponíveis:</b> '+esc(formatSlots(casting.slotsByCharacterLevel[level]||{}))+'</p>'+
      '<p>'+esc(casting.rules)+'</p>'+
      '<p class="muted">Os espaços são recuperados após um descanso longo. Mão Mágica é um dos truques iniciais obrigatórios.</p>'+
      '</section>';
  }

  if(specialization.talesTable?.length){
    content+='<section class="panel"><h3>Contos Espirituais — tabela completa</h3><p>O dado de Inspiração indica o resultado. A partir do nível 5, o d8 permite resultados 1–8; no nível 10, o d10 permite 1–10; e no nível 15, o d12 permite 1–12.</p>'+
      specialization.talesTable.map(tale=>'<article class="feature"><div class="meta">Resultado '+esc(tale.roll)+'</div><h4>'+esc(tale.name)+'</h4><p>'+esc(tale.description)+'</p></article>').join('')+
      '</section>';
  }

  if(data.fightingStyles?.length){
    content+='<section class="panel"><h3>Estilos de Luta</h3><p>'+(isPaladin?'No 2º nível, escolha um estilo. As opções adicionais de Tasha são opcionais e dependem do Mestre.':isRanger?'No 2º nível, escolha um estilo. As opções adicionais de Tasha são opcionais e dependem do Mestre.':'No 1º nível, escolha um estilo. O Campeão recebe um segundo estilo no 10º nível. As opções adicionais de Tasha são opcionais e dependem do Mestre.')+'</p><details><summary>Consultar '+data.fightingStyles.length+' estilos disponíveis</summary>'+data.fightingStyles.map(style=>'<article class="feature"><div class="meta">'+esc(style.source)+(style.optional?' · Opção adicional':'')+'</div><h4>'+esc(style.name)+'</h4><p>'+esc(style.description)+'</p></article>').join('')+'</details></section>';
  }

  if(specialization.maneuvers?.length && level>=3){
    const dice=level>=18?'d12':level>=10?'d10':'d8';
    const diceCount=level>=15?6:level>=7?5:4;
    const known=level>=15?9:level>=10?7:level>=7?5:3;
    content+='<section class="panel"><h3>Manobras do Mestre de Batalha</h3><p>Você conhece '+known+' manobras neste nível e tem '+diceCount+' dados de superioridade '+dice+'. A maioria das manobras gasta um dado; os dados são recuperados em descanso curto ou longo. A lista inclui as opções adicionais de Tasha.</p><details><summary>Consultar '+specialization.maneuvers.length+' manobras</summary>'+specialization.maneuvers.map(m=>'<article class="feature"><div class="meta">'+esc(m.source)+'</div><h4>'+esc(m.name)+'</h4><p>'+esc(m.description)+'</p></article>').join('')+'</details></section>';
  }

  if(specialization.arcaneShots?.length && level>=3){
    const available=Object.entries(specialization.arcaneShotCounts||{}).filter(([lv])=>Number(lv)<=level).sort((a,b)=>Number(a[0])-Number(b[0]));
    const shotCount=available.length?available[available.length-1][1]:2;
    content+='<section class="panel"><h3>Disparos Arcanos</h3><p>Você conhece '+shotCount+' opções neste nível. Pode aplicar uma opção por turno quando acerta um ataque à distância com arco curto ou longo; possui 2 usos por descanso curto ou longo, ou 3 a partir do nível 15. A CD das salvaguardas é 8 + bônus de proficiência + Inteligência.</p>'+specialization.arcaneShots.map(s=>'<article class="feature"><h4>'+esc(s.name)+'</h4><p>'+esc(s.description)+'</p></article>').join('')+'</section>';
  }

  if(specialization.runes?.length && level>=3){
    const known=level>=15?5:level>=10?4:level>=7?3:2;
    content+='<section class="panel"><h3>Runas do Cavaleiro Rúnico</h3><p>Você conhece '+known+' runas neste nível. Inscreve cada uma em um objeto diferente ao terminar descanso longo; a inscrição dura até o próximo descanso longo. Cada runa tem efeito passivo e ativação própria. Colina e Tempestade exigem Guerreiro 7; cada runa recupera em descanso curto ou longo até o nível 15, quando pode ser ativada duas vezes antes de descansar.</p>'+specialization.runes.map(r=>'<article class="feature"><h4>'+esc(r.name)+'</h4><p><b>Passivo:</b> '+esc(r.passive)+'</p><p><b>Ativação:</b> '+esc(r.active)+'</p></article>').join('')+'</section>';
  }

  if(data.optionalFeatures?.length){
    const available=data.optionalFeatures.filter(f=>f.level<=level);
    if(available.length)content+='<section class="panel"><h3>Características opcionais da classe</h3>'+available.map(f=>'<article class="feature"><div class="meta">Nível '+esc(f.level)+' · '+esc(f.source)+' · Opcional</div><h4>'+esc(f.name)+'</h4><p>'+esc(f.description)+'</p></article>').join('')+'</section>';
  }

  if(specialization.optionalFeatures?.length){
    const available=specialization.optionalFeatures.filter(f=>(f.level||0)<=level);
    if(available.length)content+='<section class="panel"><h3>Opções opcionais do arquétipo</h3><p>Estas regras alternativas dependem da aprovação do Mestre e substituem a característica indicada; não devem ser somadas automaticamente à versão original.</p>'+
      available.map(f=>'<article class="feature"><div class="meta">Nível '+esc(f.level)+' · '+esc(f.source)+' · Opcional</div><h4>'+esc(f.name)+'</h4><p>'+esc(f.description)+'</p></article>').join('')+'</section>';
  }

  if(isSorcerer && level>=3 && data.metamagicOptions?.length){
    const total=level>=17?4:level>=10?3:2;
    content+='<section class="panel"><h3>Metamagia — opções disponíveis</h3><p>Você conhece '+total+' opções neste nível: duas no nível 3, uma adicional no 10 e outra no 17. Escolha as que seu personagem aprendeu. Normalmente, só uma opção afeta cada magia, salvo quando uma delas permite combinação.</p>'+
      data.metamagicOptions.map(option=>'<article class="feature"><div class="meta">'+esc(option.source)+(option.optional?' · Opcional':'')+(option.canCombine?' · Pode combinar com outra Metamagia':'')+'</div><h4>'+esc(option.name)+'</h4><p><b>Custo:</b> '+esc(option.cost)+'</p><p>'+esc(option.description)+'</p></article>').join('')+
      '</section>';
  }
  if(isSorcerer && level>=2 && data.flexibleCasting){
    content+='<section class="panel"><h3>Conjuração Flexível — conversão de Pontos de Feitiçaria</h3><p>Como ação bônus, transforme pontos não gastos em um espaço de magia, pagando o custo abaixo. O espaço criado desaparece ao terminar um descanso longo.</p>'+
      '<div class="spellgroup">'+data.flexibleCasting.creation.map(slot=>'<p><b>'+esc(slot.spellLevel)+'º círculo:</b> '+esc(slot.cost)+' pontos de feitiçaria</p>').join('')+'</div>'+
      '<p>'+esc(data.flexibleCasting.conversion)+'</p><p class="muted">'+esc(data.flexibleCasting.notes)+'</p></section>';
  }

  if(isMonk && level>=2){
    content+='<section class="panel"><h3>Técnicas de Ki do Monge</h3><p>O Ki máximo é igual ao nível de Monge. Recupera todos os pontos gastos ao terminar descanso curto ou longo, após meditar pelo menos 30 minutos. CD das técnicas: 8 + bônus de proficiência + Sabedoria.</p>'+[
      ["Rajada de Golpes","Após usar a ação Atacar, gasta 1 Ki como ação bônus para fazer dois ataques desarmados."],
      ["Defesa Paciente","Gasta 1 Ki para usar a ação Esquivar como ação bônus."],
      ["Passo do Vento","Gasta 1 Ki para usar Disparada ou Desengajar como ação bônus; seu salto também tem distância dobrada até o fim do turno."],
      ["Golpe Atordoante",level>=5?"Ao acertar ataque corpo a corpo com arma, gasta 1 Ki e exige salvaguarda de Constituição contra CD de Ki; em falha, o alvo fica atordoado até o fim do próximo turno.":"Disponível a partir do 5º nível."]
    ].map(x=>'<article class="feature"><h4>'+x[0]+'</h4><p>'+x[1]+'</p></article>').join('')+'</section>';
  }

  if(specialization.shadowArts?.length && level>=3){
    content+='<section class="panel"><h3>Artes das Sombras</h3><p>As magias custam 2 pontos de Ki cada; Ilusão Menor é aprendida gratuitamente. As magias são conjuradas sem componentes materiais.</p>'+specialization.shadowArts.map(x=>'<article class="feature"><div class="meta">'+esc(x.cost)+'</div><h4>'+esc(x.name)+'</h4><p>'+esc(x.description)+'</p></article>').join('')+'</section>';
  }

  if(specialization.elementalDisciplines?.length && level>=3){
    const disciplines=specialization.elementalDisciplines.filter(x=>(x.minimumLevel||3)<=level);
    content+='<section class="panel"><h3>Disciplinas Elementais disponíveis</h3><p>O Monge aprende Sintonização Elemental e uma disciplina adicional no 3º nível; aprende mais uma disciplina nos níveis 6, 11 e 17. Os custos abaixo são pagos em Ki, não em espaços de magia. A lista mostra apenas disciplinas cujo requisito de nível já foi alcançado; a quantidade que você conhece depende das escolhas feitas ao subir de nível.</p>'+disciplines.map(x=>'<article class="feature"><div class="meta">'+esc(x.cost)+'</div><h4>'+esc(x.name)+'</h4><p>'+esc(x.description)+'</p></article>').join('')+'</section>';
  }

  if(specialization.weaponChoices?.length && level>=3){
    content+='<section class="panel"><h3>Armas Kensei — escolhas</h3>'+specialization.weaponChoices.map(group=>'<div class="spellgroup"><b>'+esc(group.name)+'</b><p>'+list(group.options)+'</p></div>').join('')+'</section>';
  }

  if(specialization.choiceGroups?.length){
    const groups=specialization.choiceGroups.filter(group=>!group.level||(mode==="all"?group.level<=level:group.level===level));
    if(groups.length){
      content+='<section class="panel"><h3>'+(isSorcerer?'Escolhas da origem feiticeira':'Escolhas do caminho')+'</h3>'+
        groups.map(group=>'<div class="spellgroup"><b>'+esc(group.title)+'</b>'+
          (group.description?'<p>'+esc(group.description)+'</p>':'')+
          (group.options||[]).map(option=>'<article class="feature"><h4>'+esc(option.name)+'</h4><p>'+esc(option.description)+'</p></article>').join('')+
        '</div>').join('')+'</section>';
    }
  }

  if(specialization.surgeTable?.length && (isSorcerer || level>=3)){
    content+='<section class="panel"><h3>'+(isSorcerer?'Tabela de Surto de Magia Selvagem (d100)':'Tabela de Surto Selvagem (1d8)')+'</h3>'+
      (isSorcerer?'<p>Depois de conjurar uma magia de Feiticeiro de 1º círculo ou superior, o Mestre pode pedir um teste d20; em 1, role nesta tabela d100. A partir do nível 14, role duas vezes e escolha um resultado.</p>':'')+
      specialization.surgeTable.map(item=>'<article class="feature"><div class="meta">Resultado '+esc(item.roll)+'</div><h4>'+esc(item.name)+'</h4><p>'+esc(item.description)+'</p></article>').join('')+
      '</section>';
  }

  if(isWarlock && pactBoons.length){
    content+='<section class="panel"><h3>Dádivas do Pacto — escolha no nível 3</h3>'+
      '<p>Escolha uma das dádivas abaixo. O Pacto do Talismã é uma opção opcional de Tasha.</p>'+
      pactBoons.map(pactBoonCard).join("")+'</section>';
  }

  if(isWarlock && invocations.length){
    const groups=[...new Set(invocations.map(x=>x.category||"Outras invocações"))];
    content+='<section class="panel"><h3>Invocações Místicas disponíveis</h3>'+
      '<p>No nível '+level+', a progressão permite conhecer até '+progression.invocationsKnown+' invocações. A lista abaixo mostra as que atingiram o nível mínimo; verifique também os requisitos de pacto ou magia.</p>'+
      '<details class="invocation-list"><summary>Consultar '+invocations.length+' invocações disponíveis</summary>'+
      groups.map(group=>'<section class="invocation-group"><h4>'+esc(group)+'</h4>'+invocations.filter(x=>(x.category||"Outras invocações")===group).map(invocationCard).join("")+'</section>').join("")+
      '</details></section>';
  }

  if(spellRows.length){
    content+='<section class="panel"><h3>'+(isPaladin?'Magias do juramento sempre preparadas':isRanger?'Magias adicionais do arquétipo':isSorcerer?'Magias adicionais conhecidas da origem':isArtificer?'Magias do especialista sempre preparadas':data.domains?'Magias do domínio sempre preparadas':isWarlock?'Magias expandidas do patrono':isDruid?'Magias do Círculo sempre preparadas':'Magias de domínio sempre preparadas')+'</h3>'+
      '<p>'+(isSorcerer?'Estas magias são aprendidas nos níveis de Feiticeiro indicados e não contam no limite de magias conhecidas.':isRanger?'Estas magias são aprendidas como magias conhecidas adicionais do Patrulheiro. Não contam contra o limite de magias conhecidas, mas usam os espaços normais da classe.':isArtificer?'Estas magias ficam sempre preparadas a partir do nível de Artífice indicado e não contam no limite de magias preparadas.':isWarlock?'Estas magias são acrescentadas às opções de magia de Bruxo; não se tornam automaticamente magias conhecidas.': 'Estas magias ficam sempre preparadas a partir do nível indicado e não contam no limite de magias preparadas pela classe.')+'</p>'+
      spellRows.map(entry=>'<div class="spellgroup"><b>'+(isSorcerer?'Nível de Feiticeiro ':isArtificer?'Nível de Artífice ':'Nível ')+esc(entry.clericLevel||entry.level)+(entry.circle?' · '+esc(entry.circle)+'º círculo':'')+'</b><p>'+list(entry.spells)+'</p></div>').join("")+
      '</section>';
  }
  if(isWarlock && specialization.expandedSpellList?.length){
    content+='<section class="panel"><h3>Magias expandidas registradas na ficha</h3><p>Opções adicionais da lista do patrono. Não são automaticamente conhecidas.</p><p>'+list(specialization.expandedSpellList)+'</p></section>';
  }
  if(specialization.spellListsByChoice){
    const title=isDruid?'Terrenos de iniciação e magias do Círculo da Terra':'Magias expandidas por linhagem do Gênio';
    const intro=isDruid?'Escolha o terreno em que foi iniciado. A lista correspondente fica sempre preparada nos níveis indicados e não conta no limite diário.':'Ao escolher O Gênio, selecione a linhagem correspondente.';
    content+='<section class="panel"><h3>'+title+'</h3><p>'+intro+'</p>'+
      Object.entries(specialization.spellListsByChoice).map(([kind,spells])=>'<div class="spellgroup"><b>'+esc(kind.toUpperCase())+'</b><p>'+list(spells)+'</p></div>').join("")+'</section>';
  }
  if(specialization.bonusCantrips?.length){
    content+='<section class="panel"><h3>Truques adicionais</h3><p>'+list(specialization.bonusCantrips)+'</p></section>';
  }

  if(isArtificer && specialization.elixirTable?.length && level>=3){
    content+='<section class="panel"><h3>Elixir Experimental — tabela de efeitos</h3>'+
      '<p>O elixir gratuito criado ao concluir um descanso longo usa 1d6. Ao gastar um espaço de magia para criar elixir adicional, você escolhe o efeito.</p>'+
      specialization.elixirTable.map(item=>'<article class="feature"><div class="meta">Resultado '+esc(item.roll)+'</div><h4>'+esc(item.name)+'</h4><p>'+esc(item.description)+'</p></article>').join('')+'</section>';
  }
  if(isArtificer && specialization.armorModels?.length && level>=3){
    content+='<section class="panel"><h3>Modelos da Armadura Arcana</h3><p>Escolha Guardião ou Infiltrador no 3º nível. Pode mudar de modelo ao terminar um descanso curto ou longo.</p>'+
      specialization.armorModels.map(item=>'<article class="feature"><h4>'+esc(item.name)+'</h4><p>'+esc(item.description)+'</p></article>').join('')+'</section>';
  }
  if(isArtificer && specialization.cannonModes?.length && level>=3){
    content+='<section class="panel"><h3>Modos do Canhão Místico</h3><p>Escolha um modo quando cria o canhão. Você pode comandá-lo com sua ação bônus.</p>'+
      specialization.cannonModes.map(item=>'<article class="feature"><h4>'+esc(item.name)+'</h4><p>'+esc(item.description)+'</p></article>').join('')+'</section>';
  }
  if(isArtificer && data.infusions?.length){
    const availableInfusions=data.infusions.filter(item=>item.minLevel<=level);
    const itemGroups=(data.replicableItems||[]).filter(group=>group.level<=level);
    if(availableInfusions.length){
      content+='<section class="panel"><h3>Infusões disponíveis no nível '+level+'</h3>'+
        '<p>Você conhece até '+esc(progression.infusionsKnown)+' receitas e pode manter '+esc(progression.infusedItems)+' itens infundidos simultaneamente. A lista abaixo mostra as receitas cujo nível mínimo já foi alcançado. Cada infusão só pode estar ativa em um objeto por vez, salvo regra que diga o contrário.</p>'+
        '<details open><summary>Consultar '+availableInfusions.length+' infusões disponíveis</summary>'+
        availableInfusions.map(item=>'<article class="feature"><div class="meta">Nível mínimo '+esc(item.minLevel)+' · '+esc(item.source)+(item.repeatable?' · Pode ser aprendida várias vezes':'')+'</div><h4>'+esc(item.name)+'</h4><p><b>Objeto:</b> '+esc(item.item)+'</p><p>'+esc(item.description)+'</p></article>').join('')+
        '</details></section>';
    }
    if(itemGroups.length){
      content+='<section class="panel"><h3>Replicar Item Mágico — opções por nível</h3>'+
        '<p>Quando aprende esta infusão, escolha um item permitido; cada aprendizado de Replicar Item Mágico permite replicar um item diferente. As opções abaixo são as tabelas de referência de Tasha. Também existem opções para itens mágicos comuns de outros livros, como indicado nas regras e sujeito à aprovação do Mestre.</p>'+
        itemGroups.map(group=>'<div class="spellgroup"><b>Artífice nível '+esc(group.level)+'</b><p>'+group.items.map(item=>esc(item.name)+(item.attunement?' (requer sintonização)':' (não requer sintonização)')).join(' · ')+'</p></div>').join('')+
        '</section>';
    }
  }

  content+='<p class="muted">Descrições explicativas em linguagem própria, baseadas nas regras de D&D 5e 2014. As magias serão detalhadas no Grimório. Fontes e opções de cenário estão identificadas em cada característica.</p>';
  $("#details").innerHTML=content;
}

init();
