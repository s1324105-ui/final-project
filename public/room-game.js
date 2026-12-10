const DRINKS = [
    { id: 'coffee', name: 'コーヒー', note: 'ほろにが、ひと息', icon: '☕', pale: '#f2e9df', species: '炎猫ルゥ', color: '#db8b56', light: '#f5c87a', dark: '#a85445', element: 'FLAME · ほのお' },
    { id: 'tea', name: 'お茶', note: 'すっきり、やさしい', icon: '🍵', pale: '#e9efe2', species: '木もれび梟トト', color: '#8ca87a', light: '#c3d697', dark: '#58755c', element: 'GROVE · こもれび' },
    { id: 'soda', name: 'ソーダ', note: 'しゅわっと、爽快', icon: '🥤', pale: '#e7eff0', species: 'ぱちぱち竜ラムネ', color: '#75a9ae', light: '#b1e2d9', dark: '#587ba0', element: 'SPARK · かみなり' },
    { id: 'milk', name: 'ミルク', note: 'まろやか、ほっとする', icon: '🥛', pale: '#f2efdf', species: '月羊ミル', color: '#d6cda5', light: '#fff0be', dark: '#a9a07e', element: 'MOON · おつきさま' },
    { id: 'juice', name: 'フルーツジュース', note: 'あまずっぱい、元気', icon: '🍊', pale: '#f5e9dc', species: '柑橘狐ポン', color: '#e99b59', light: '#ffd782', dark: '#cb704f', element: 'CITRUS · たいよう' }
];

const PATTERNS = ['solid', 'stripes', 'dots', 'waves'];
const DECORATION_GLYPHS = { sparkle: '✦', star: '★', flower: '✿', leaf: '✿', heart: '♥', drop: '◆', bubble: '○', wave: '〰' };
const DECORATIONS = Object.keys(DECORATION_GLYPHS);
const FURNITURE = [
    { type: 'plant', name: '観葉植物', icon: '🪴' },
    { type: 'lamp', name: 'ランプ', icon: '🏮' },
    { type: 'bookshelf', name: '本だな', icon: '📚' },
    { type: 'bed', name: 'ベッド', icon: '🛏️' },
    { type: 'cushion', name: 'クッション', icon: '🧸' },
    { type: 'star', name: '星かざり', icon: '⭐' }
];
const MAX_ROOM_ITEMS = 20;
const FLAG_STORE_KEY = 'drink-flag-gallery-v2';
const LEGACY_FLAG_STORE_KEY = 'drink-flag-gallery-v1';
const BEAST_STORE_KEY = 'nomimajuu-beasts-v1';
const ROOM_STORE_KEY = 'nomimajuu-rooms-v1';

const drinkGrid = document.getElementById('drinkGrid');
const themeInput = document.getElementById('themeInput');
const conditionsInput = document.getElementById('conditionsInput');
const createButton = document.getElementById('createButton');
const enterRoomButton = document.getElementById('enterRoomButton');
const generationStatus = document.getElementById('generationStatus');
const status = document.getElementById('status');
const roomBoard = document.getElementById('roomBoard');
const roomContent = document.getElementById('roomContent');

let selectedDrink = null;
let generatedBeast = null;
let generatedFlag = null;
let currentBeast = null;
let currentFlag = null;
let currentBond = 0;
let currentRoomItems = [];
let currentRoomSaveId = null;
let activeDrag = null;
let savedBeasts = loadBeasts();
let savedFlags = loadFlags();
let savedRooms = loadRooms();
let statusTimer = null;

function newId(prefix) {
    const random = Math.random().toString(36).slice(2, 9);
    return `${prefix}-${Date.now()}-${random}`;
}

function copy(value) {
    return JSON.parse(JSON.stringify(value));
}

function readStore(key, fallback) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || 'null');
        return value === null ? fallback : value;
    } catch (_) {
        return fallback;
    }
}

function writeStore(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (_) {
        return false;
    }
}

function validColor(value) {
    return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

function validDesign(design) {
    return Boolean(design && validColor(design.baseColor) && validColor(design.patternColor) && PATTERNS.includes(design.pattern));
}

function validDecoration(item) {
    return Boolean(item && DECORATIONS.includes(item.type) && validColor(item.color)
        && Number.isFinite(item.x) && Number.isFinite(item.y));
}

function validDrawing(item) {
    return Boolean(item && typeof item.d === 'string' && item.d.length <= 20000
        && validColor(item.color) && Number.isFinite(item.width) && item.width >= 1 && item.width <= 24);
}

function normalizeFlag(item) {
    if (!item || typeof item.id !== 'string' || typeof item.drink !== 'string' || !validDesign(item.design)) return null;
    const decorations = Array.isArray(item.decorations) ? item.decorations.filter(validDecoration).slice(0, 8) : [];
    const drawings = Array.isArray(item.drawings) ? item.drawings.filter(validDrawing).slice(0, 100) : [];
    return {
        ...item,
        name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : `${item.drink}のフラッグ`,
        decorations,
        drawings
    };
}

function loadFlags() {
    const current = readStore(FLAG_STORE_KEY, null);
    if (Array.isArray(current)) return current.map(normalizeFlag).filter(Boolean);
    const old = readStore(LEGACY_FLAG_STORE_KEY, []);
    if (!Array.isArray(old)) return [];
    const migrated = old.map(item => item && validDesign(item.design) ? normalizeFlag({
        id: typeof item.id === 'string' ? item.id : newId('flag'),
        name: item.name,
        drink: item.drink,
        design: item.design,
        decorations: [],
        drawings: [],
        savedAt: item.savedAt || new Date().toISOString()
    }) : null).filter(Boolean);
    if (migrated.length) writeStore(FLAG_STORE_KEY, migrated);
    return migrated;
}

function validBeastData(item) {
    return Boolean(item && typeof item.id === 'string' && DRINKS.some(drink => drink.id === item.type)
        && item.beast && typeof item.beast.species === 'string' && typeof item.beast.nickname === 'string'
        && validColor(item.beast.color) && validColor(item.beast.light) && validColor(item.beast.dark));
}

function loadBeasts() {
    const stored = readStore(BEAST_STORE_KEY, []);
    return Array.isArray(stored) ? stored.filter(validBeastData) : [];
}

function loadRooms() {
    const stored = readStore(ROOM_STORE_KEY, []);
    if (!Array.isArray(stored)) return [];
    return stored.filter(item => item && typeof item.id === 'string' && typeof item.name === 'string'
        && validBeastData(item.companion) && Array.isArray(item.items)
        && item.items.every(roomItem => roomItem && typeof roomItem.id === 'string'
            && typeof roomItem.type === 'string' && Number.isFinite(roomItem.x) && Number.isFinite(roomItem.y))
        && (!item.flag || normalizeFlag(item.flag)));
}

function renderDrinkOptions() {
    drinkGrid.replaceChildren();
    DRINKS.forEach(drink => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'drink-option';
        button.dataset.drink = drink.id;
        button.style.setProperty('--drink-pale', drink.pale);
        button.setAttribute('aria-pressed', 'false');
        const icon = document.createElement('span');
        icon.className = 'drink-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = drink.icon;
        const copyText = document.createElement('span');
        copyText.className = 'drink-copy';
        const name = document.createElement('b');
        name.textContent = drink.name;
        const note = document.createElement('small');
        note.textContent = drink.note;
        copyText.append(name, note);
        button.append(icon, copyText);
        button.addEventListener('click', () => selectDrink(drink));
        drinkGrid.appendChild(button);
    });
}

function selectDrink(drink) {
    selectedDrink = drink;
    themeInput.value = drink.name;
    drinkGrid.querySelectorAll('[data-drink]').forEach(button => {
        const active = button.dataset.drink === drink.id;
        button.classList.toggle('selected', active);
        button.setAttribute('aria-pressed', String(active));
    });
    clearGeneratedSet();
    updateCreateButton();
}

function clearGeneratedSet() {
    generatedBeast = null;
    generatedFlag = null;
    generationStatus.hidden = true;
    generationStatus.textContent = '';
    document.getElementById('creationFlag').replaceChildren();
    document.getElementById('creationFlag').hidden = true;
    document.getElementById('creationNames').hidden = true;
    enterRoomButton.hidden = true;
    document.getElementById('previewEyebrow').textContent = selectedDrink ? `${selectedDrink.element} FAMILIAR` : 'A LITTLE MYSTERY';
    document.getElementById('previewArt').innerHTML = selectedDrink ? creatureArt(selectedDrink) : '<div class="orb"><span>?</span></div>';
    document.getElementById('previewTitle').textContent = selectedDrink ? selectedDrink.species : 'まだ見ぬ相棒';
    document.getElementById('previewDescription').textContent = selectedDrink
        ? `${selectedDrink.name}から生まれる魔獣だよ。\nひとことを添えてみてね。`
        : '飲み物を選ぶと、\n魔獣とフラッグが現れるよ。';
    document.getElementById('previewFootnote').textContent = selectedDrink
        ? `${selectedDrink.name}をテーマに、魔獣とフラッグを作ります`
        : 'きみの好きな飲み物から生まれるよ';
}

function updateCreateButton() {
    createButton.disabled = !selectedDrink || !themeInput.value.trim();
}

async function createSet() {
    const theme = themeInput.value.trim();
    if (!selectedDrink || !theme) return;
    setGeneration(true, '飲み物から魔獣とフラッグを作っています…');
    try {
        const [beastResponse, flagResponse] = await Promise.all([
            fetch('/api/nomimajuu', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ theme, conditions: conditionsInput.value.trim(), type: selectedDrink.id })
            }),
            fetch('/api/flag', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ drink: theme })
            })
        ]);
        const [beastResult, flagResult] = await Promise.all([beastResponse.json(), flagResponse.json()]);
        if (!beastResponse.ok) throw new Error(beastResult.error || '魔獣を作れませんでした。');
        if (!flagResponse.ok) throw new Error(flagResult.error || 'フラッグを作れませんでした。');
        const design = flagResult.design || (typeof flagResult.json === 'string' ? JSON.parse(flagResult.json) : null);
        if (!beastResult.beast || beastResult.beast.type !== selectedDrink.id || !validDesign(design)) {
            throw new Error('作成データを読み込めませんでした。もう一度試してね。');
        }
        generatedBeast = beastResult.beast;
        generatedFlag = {
            id: newId('flag-draft'),
            name: `${theme}のフラッグ`,
            drink: theme,
            design,
            decorations: [],
            drawings: [],
            savedAt: new Date().toISOString()
        };
        renderCreation();
        setGeneration(false, 'できあがり！名前をつけて、お部屋に迎えよう。');
        enterRoomButton.hidden = false;
        document.getElementById('creationNames').hidden = false;
        document.getElementById('beastNameInput').value = generatedBeast.nickname;
        document.getElementById('flagNameInput').value = generatedFlag.name;
    } catch (error) {
        setGeneration(false, error.message || '作成できませんでした。もう一度試してね。');
    }
}

function setGeneration(isLoading, message) {
    createButton.disabled = isLoading || !selectedDrink || !themeInput.value.trim();
    drinkGrid.querySelectorAll('button').forEach(button => { button.disabled = isLoading; });
    themeInput.disabled = isLoading;
    conditionsInput.disabled = isLoading;
    generationStatus.hidden = !message;
    generationStatus.textContent = message || '';
    if (isLoading) enterRoomButton.hidden = true;
}

function renderCreation() {
    const drink = DRINKS.find(item => item.id === generatedBeast.type) || selectedDrink;
    document.getElementById('previewEyebrow').textContent = `${generatedBeast.element || drink.element} FAMILIAR`;
    document.getElementById('previewArt').innerHTML = creatureArt({ ...drink, ...generatedBeast });
    document.getElementById('previewTitle').textContent = generatedBeast.species;
    document.getElementById('previewDescription').textContent = generatedBeast.description;
    const flag = document.getElementById('creationFlag');
    flag.replaceChildren(createFlagSvg(generatedFlag.design, generatedFlag.decorations, generatedFlag.drawings));
    flag.hidden = false;
    document.getElementById('previewFootnote').textContent = `${themeInput.value.trim()}から生まれた魔獣とフラッグ`;
}

function creatureArt(drink) {
    const safeType = DRINKS.some(item => item.id === drink.id) ? drink.id : 'coffee';
    const color = validColor(drink.color) ? drink.color : '#8ca87a';
    const light = validColor(drink.light) ? drink.light : '#c3d697';
    const dark = validColor(drink.dark) ? drink.dark : '#58755c';
    return `<div class="creature-3d creature-${safeType}" style="--creature-color:${color};--creature-light:${light};--creature-dark:${dark}" aria-hidden="true">
        <div class="creature-tail"></div><div class="creature-ear ear-left"></div><div class="creature-ear ear-right"></div>
        <div class="creature-body"><div class="creature-belly"></div><div class="creature-face"><i class="creature-eye eye-left"></i><i class="creature-eye eye-right"></i><i class="creature-cheek cheek-left"></i><i class="creature-cheek cheek-right"></i><i class="creature-muzzle"><b></b></i></div></div>
        <div class="creature-crest"></div><div class="creature-shine"></div><div class="creature-shadow"></div>
    </div>`;
}

function createSvgElement(name, attributes = {}) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, String(value)));
    return element;
}

function createFlagSvg(design, decorations = [], drawings = []) {
    const svg = createSvgElement('svg', { viewBox: '0 0 320 300', class: 'flag-svg', role: 'img', 'aria-label': '三角のフラッグ' });
    const defs = createSvgElement('defs');
    const clipId = `room-flag-${Math.random().toString(36).slice(2)}`;
    const clip = createSvgElement('clipPath', { id: clipId });
    clip.appendChild(createSvgElement('path', { d: 'M42 43 H284 L42 243 Z' }));
    defs.appendChild(clip);
    svg.appendChild(defs);
    svg.appendChild(createSvgElement('line', { x1: 35, y1: 24, x2: 35, y2: 267, stroke: '#876f54', 'stroke-width': 7, 'stroke-linecap': 'round' }));
    svg.appendChild(createSvgElement('path', { d: 'M42 43 H284 L42 243 Z', fill: design.baseColor }));
    const patternGroup = createSvgElement('g', { 'clip-path': `url(#${clipId})`, fill: design.patternColor, stroke: design.patternColor });
    if (design.pattern === 'stripes') {
        for (let x = 55; x < 300; x += 54) patternGroup.appendChild(createSvgElement('rect', { x, y: 35, width: 25, height: 220 }));
    } else if (design.pattern === 'dots') {
        for (let y = 65; y < 225; y += 42) for (let x = 68; x < 256; x += 43) {
            patternGroup.appendChild(createSvgElement('circle', { cx: x, cy: y, r: 9, fill: design.patternColor, stroke: 'none' }));
        }
    } else if (design.pattern === 'waves') {
        for (let y = 55; y < 250; y += 38) patternGroup.appendChild(createSvgElement('path', {
            d: `M30 ${y} C70 ${y - 22} 94 ${y + 22} 135 ${y} S200 ${y - 22} 245 ${y} S295 ${y + 20} 320 ${y}`,
            fill: 'none', stroke: design.patternColor, 'stroke-width': 9, 'stroke-linecap': 'round'
        }));
    }
    svg.appendChild(patternGroup);
    decorations.filter(validDecoration).forEach(item => {
        const glyph = createSvgElement('text', { x: item.x, y: item.y + 8, fill: item.color, 'font-size': 23, 'text-anchor': 'middle', 'font-family': 'sans-serif' });
        glyph.textContent = DECORATION_GLYPHS[item.type];
        svg.appendChild(glyph);
    });
    drawings.filter(validDrawing).forEach(item => svg.appendChild(createSvgElement('path', {
        d: item.d, fill: 'none', stroke: item.color, 'stroke-width': item.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
    })));
    return svg;
}

function enterRoom() {
    if (!generatedBeast || !generatedFlag) return;
    currentBeast = {
        id: newId('beast-draft'),
        type: generatedBeast.type,
        drink: themeInput.value.trim(),
        theme: themeInput.value.trim(),
        name: document.getElementById('beastNameInput').value.trim().slice(0, 12) || generatedBeast.nickname,
        beast: copy(generatedBeast),
        savedAt: null
    };
    currentFlag = { ...copy(generatedFlag), name: document.getElementById('flagNameInput').value.trim() || generatedFlag.name };
    document.getElementById('flagNameInput').value = currentFlag.name;
    document.getElementById('roomFlagNameInput').value = currentFlag.name;
    currentBond = 0;
    currentRoomSaveId = null;
    document.getElementById('roomNameInput').value = `${currentBeast.name}のおへや`;
    currentRoomItems = [
        { id: newId('item'), type: 'rug', x: 51, y: 84 },
        { id: newId('item'), type: 'plant', x: 14, y: 70 },
        { id: newId('item'), type: 'flag', x: 51, y: 27 },
        { id: newId('item'), type: 'companion', x: 51, y: 68 }
    ];
    showGame();
    showStatus(`${currentBeast.name}が新しいお部屋にやってきたよ。`);
}

function showGame() {
    document.getElementById('welcomeScreen').hidden = true;
    document.getElementById('gameScreen').hidden = false;
    renderGame();
    document.getElementById('gameScreen').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showWelcome() {
    document.getElementById('gameScreen').hidden = true;
    document.getElementById('welcomeScreen').hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderGame() {
    if (!currentBeast) return;
    const drink = DRINKS.find(item => item.id === currentBeast.type) || DRINKS[0];
    const familiar = { ...drink, ...currentBeast.beast };
    document.getElementById('beastElement').textContent = `${familiar.element || drink.element} FAMILIAR`;
    document.getElementById('gameArt').innerHTML = creatureArt(familiar);
    document.getElementById('beastSpecies').textContent = familiar.species || drink.species;
    document.getElementById('beastNameDisplay').textContent = currentBeast.name;
    document.getElementById('beastDrinkLabel').textContent = currentBeast.drink;
    document.getElementById('beastStage').textContent = 'おへやの相棒';
    document.getElementById('bondLabel').textContent = `${currentBond}%`;
    document.getElementById('bondFill').style.width = `${currentBond}%`;
    document.getElementById('bondDots').innerHTML = Array.from({ length: 5 }, (_, index) => `<i class="${currentBond >= (index + 1) * 20 ? 'on' : ''}"></i>`).join('');
    document.getElementById('beastQuote').textContent = currentBond > 0 ? (familiar.quote || '「ここが、ぼくのおへや？」') : '「よろしくね！」';
    document.getElementById('roomFlagCaption').textContent = currentFlag ? `${currentFlag.name} · ${currentFlag.drink}` : 'まだフラッグがありません';
    document.getElementById('saveFlagButton').disabled = !currentFlag;
    renderRoom();
    updateFurnitureButtons();
}

function getFurniture(type) {
    return FURNITURE.find(item => item.type === type) || { type, name: type, icon: '✨' };
}

function renderRoom() {
    roomContent.replaceChildren();
    if (!currentBeast) return;
    const companion = { id: '__companion__', type: 'companion', x: 51, y: 68 };
    const items = [...currentRoomItems.filter(item => item.type !== 'companion'), companion];
    items.forEach(item => {
        const wrapper = document.createElement('div');
        wrapper.className = `room-object room-object-${item.type}`;
        wrapper.dataset.id = item.id;
        wrapper.dataset.type = item.type;
        wrapper.style.left = `${item.x}%`;
        wrapper.style.top = `${item.y}%`;
        wrapper.setAttribute('role', 'group');
        wrapper.setAttribute('tabindex', item.type === 'companion' ? '-1' : '0');
        const furniture = getFurniture(item.type);
        wrapper.setAttribute('aria-label', item.type === 'companion' ? currentBeast.name : `${furniture.name}。矢印キーで移動、Deleteで片づける`);

        const art = document.createElement('span');
        art.className = 'room-object-emoji';
        if (item.type === 'companion') {
            const drink = DRINKS.find(entry => entry.id === currentBeast.type) || DRINKS[0];
            art.innerHTML = creatureArt({ ...drink, ...currentBeast.beast });
        } else if (item.type === 'flag') {
            if (currentFlag) art.appendChild(createFlagSvg(currentFlag.design, currentFlag.decorations, currentFlag.drawings));
            else art.textContent = '🏳️';
        } else {
            art.textContent = furniture.icon;
        }
        wrapper.appendChild(art);
        if (item.type !== 'companion') {
            const label = document.createElement('small');
            label.className = 'object-label';
            label.textContent = item.type === 'flag' ? (currentFlag?.name || 'フラッグ') : furniture.name;
            wrapper.appendChild(label);
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'object-remove';
            remove.dataset.removeId = item.id;
            remove.setAttribute('aria-label', `${label.textContent}を片づける`);
            remove.textContent = '×';
            wrapper.appendChild(remove);
        }
        roomContent.appendChild(wrapper);
    });
}

function renderFurnitureOptions() {
    const holder = document.getElementById('furnitureOptions');
    holder.replaceChildren();
    FURNITURE.forEach(item => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'furniture-option';
        button.dataset.furniture = item.type;
        const icon = document.createElement('span');
        icon.textContent = item.icon;
        const name = document.createElement('span');
        name.textContent = item.name;
        button.append(icon, name);
        button.addEventListener('click', () => addFurniture(item.type));
        holder.appendChild(button);
    });
}

function updateFurnitureButtons() {
    document.querySelectorAll('[data-furniture]').forEach(button => {
        button.disabled = currentRoomItems.filter(item => item.type !== 'companion').length >= MAX_ROOM_ITEMS;
    });
}

function addFurniture(type) {
    if (!currentBeast || currentRoomItems.filter(item => item.type !== 'companion').length >= MAX_ROOM_ITEMS) return;
    const index = currentRoomItems.filter(item => item.type !== 'companion').length;
    const column = index % 5;
    const row = Math.floor(index / 5);
    currentRoomItems.push({ id: newId('item'), type, x: 19 + column * 15, y: Math.min(83, 55 + row * 12) });
    renderRoom();
    updateFurnitureButtons();
}

function placeFlagInRoom(flag) {
    currentFlag = copy(flag);
    document.getElementById('roomFlagNameInput').value = currentFlag.name;
    if (!currentRoomItems.some(item => item.type === 'flag')) {
        currentRoomItems.push({ id: newId('item'), type: 'flag', x: 51, y: 27 });
    }
    renderGame();
}

function showStatus(message) {
    status.textContent = message;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { status.textContent = ''; }, 3600);
}

function saveBeast() {
    if (!currentBeast) return;
    const saved = {
        ...copy(currentBeast),
        name: currentBeast.name.trim() || currentBeast.beast.nickname,
        bond: currentBond,
        savedAt: new Date().toISOString()
    };
    const index = savedBeasts.findIndex(item => item.id === saved.id);
    const previous = savedBeasts;
    savedBeasts = [...savedBeasts];
    if (index >= 0) savedBeasts[index] = saved;
    else savedBeasts.push(saved);
    if (!writeStore(BEAST_STORE_KEY, savedBeasts)) {
        savedBeasts = previous;
        showStatus('保存できませんでした。ブラウザーの保存容量を確認してください。');
        return;
    }
    currentBeast = saved;
    renderCollections();
    showStatus(`${saved.name}を魔獣コレクションに保存したよ。`);
}

function saveFlag() {
    if (!currentFlag) return;
    const nameInput = document.getElementById('roomFlagNameInput');
    const name = (nameInput.value || currentFlag.name).trim();
    if (!name) {
        nameInput.focus();
        showStatus('フラッグに名前をつけてね。');
        return;
    }
    currentFlag.name = name.slice(0, 40);
    nameInput.value = currentFlag.name;
    const saved = { ...copy(currentFlag), savedAt: new Date().toISOString() };
    const index = savedFlags.findIndex(item => item.id === saved.id);
    const previous = savedFlags;
    savedFlags = [...savedFlags];
    if (index >= 0) savedFlags[index] = saved;
    else {
        saved.id = newId('flag');
        currentFlag.id = saved.id;
        savedFlags.push(saved);
    }
    if (!writeStore(FLAG_STORE_KEY, savedFlags)) {
        savedFlags = previous;
        showStatus('保存できませんでした。ブラウザーの保存容量を確認してください。');
        return;
    }
    renderGame();
    renderCollections();
    showStatus(`「${saved.name}」をフラッグコレクションに保存したよ。`);
}

function saveRoom() {
    if (!currentBeast) return;
    const input = document.getElementById('roomNameInput');
    const name = input.value.trim() || `${currentBeast.name}のおへや`;
    const saved = {
        id: currentRoomSaveId || newId('room'),
        name: name.slice(0, 40),
        companion: { ...copy(currentBeast), bond: currentBond },
        flag: currentFlag ? copy(currentFlag) : null,
        items: currentRoomItems.filter(item => item.type !== 'companion').map(item => ({ ...item })),
        savedAt: new Date().toISOString()
    };
    const index = savedRooms.findIndex(item => item.id === saved.id);
    const previous = savedRooms;
    savedRooms = [...savedRooms];
    if (index >= 0) savedRooms[index] = saved;
    else savedRooms.push(saved);
    if (!writeStore(ROOM_STORE_KEY, savedRooms)) {
        savedRooms = previous;
        showStatus('お部屋を保存できませんでした。ブラウザーの保存容量を確認してください。');
        return;
    }
    currentRoomSaveId = saved.id;
    input.value = saved.name;
    renderCollections();
    showStatus(`「${saved.name}」の配置を保存したよ。`);
}

function roomItemDefaults() {
    const items = [
        { id: newId('item'), type: 'rug', x: 51, y: 84 },
        { id: newId('item'), type: 'plant', x: 14, y: 70 }
    ];
    if (currentFlag) items.push({ id: newId('item'), type: 'flag', x: 51, y: 27 });
    return items;
}

function loadSavedBeast(id) {
    const saved = savedBeasts.find(item => item.id === id);
    if (!saved) return;
    currentBeast = copy(saved);
    currentBond = Number.isFinite(saved.bond) ? saved.bond : 0;
    const matchingFlag = [...savedFlags].reverse().find(flag => flag.drink === saved.drink);
    currentFlag = matchingFlag ? copy(matchingFlag) : null;
    document.getElementById('flagNameInput').value = currentFlag?.name || '';
    document.getElementById('roomFlagNameInput').value = currentFlag?.name || '';
    currentRoomItems = [...roomItemDefaults(), { id: newId('item'), type: 'companion', x: 51, y: 68 }];
    currentRoomSaveId = null;
    document.getElementById('roomNameInput').value = `${currentBeast.name}のおへや`;
    showGame();
    showStatus(`${currentBeast.name}とお部屋に戻ったよ。`);
}

function loadSavedRoom(id) {
    const saved = savedRooms.find(item => item.id === id);
    if (!saved) return;
    currentBeast = copy(saved.companion);
    currentBond = Number.isFinite(saved.companion.bond) ? saved.companion.bond : 0;
    currentFlag = saved.flag ? copy(saved.flag) : null;
    document.getElementById('flagNameInput').value = currentFlag?.name || '';
    document.getElementById('roomFlagNameInput').value = currentFlag?.name || '';
    currentRoomItems = copy(saved.items).filter(item => item.type !== 'companion');
    currentRoomItems.push({ id: newId('item'), type: 'companion', x: 51, y: 68 });
    currentRoomSaveId = saved.id;
    document.getElementById('roomNameInput').value = saved.name;
    showGame();
    showStatus(`「${saved.name}」のお部屋を開いたよ。`);
}

function renderCollections() {
    renderBeastCollection();
    renderFlagCollection();
    renderRoomCollection();
}

function renderBeastCollection() {
    const holder = document.getElementById('savedBeasts');
    holder.replaceChildren();
    document.getElementById('beastCount').textContent = String(savedBeasts.length);
    document.getElementById('beastsEmpty').hidden = savedBeasts.length > 0;
    holder.hidden = savedBeasts.length === 0;
    savedBeasts.forEach(item => {
        const card = document.createElement('article');
        card.className = 'saved-card';
        const art = document.createElement('div');
        art.className = 'saved-art';
        const drink = DRINKS.find(entry => entry.id === item.type) || DRINKS[0];
        art.innerHTML = creatureArt({ ...drink, ...item.beast });
        const copyText = document.createElement('div');
        copyText.className = 'saved-card-copy';
        const name = document.createElement('strong');
        name.textContent = item.name;
        const description = document.createElement('small');
        description.textContent = `${item.drink} · ${item.beast.species}`;
        const actions = document.createElement('div');
        actions.className = 'saved-card-actions';
        actions.append(makeCardButton('この子と遊ぶ', () => loadSavedBeast(item.id)), makeCardButton('削除', () => deleteSaved('beast', item.id), 'delete-card'));
        copyText.append(name, description, actions);
        card.append(art, copyText);
        holder.appendChild(card);
    });
}

function renderFlagCollection() {
    const holder = document.getElementById('savedFlags');
    holder.replaceChildren();
    document.getElementById('flagCount').textContent = String(savedFlags.length);
    document.getElementById('flagsEmpty').hidden = savedFlags.length > 0;
    holder.hidden = savedFlags.length === 0;
    savedFlags.forEach(item => {
        const card = document.createElement('article');
        card.className = 'saved-card';
        const art = document.createElement('div');
        art.className = 'saved-art';
        art.appendChild(createFlagSvg(item.design, item.decorations, item.drawings));
        const copyText = document.createElement('div');
        copyText.className = 'saved-card-copy';
        const name = document.createElement('strong');
        name.textContent = item.name;
        const description = document.createElement('small');
        description.textContent = item.drink;
        const actions = document.createElement('div');
        actions.className = 'saved-card-actions';
        actions.append(makeCardButton('お部屋に飾る', () => useSavedFlag(item.id)), makeCardButton('削除', () => deleteSaved('flag', item.id), 'delete-card'));
        copyText.append(name, description, actions);
        card.append(art, copyText);
        holder.appendChild(card);
    });
}

function renderRoomCollection() {
    const holder = document.getElementById('savedRooms');
    holder.replaceChildren();
    document.getElementById('roomCount').textContent = String(savedRooms.length);
    document.getElementById('roomsEmpty').hidden = savedRooms.length > 0;
    holder.hidden = savedRooms.length === 0;
    savedRooms.forEach(item => {
        const card = document.createElement('article');
        card.className = 'saved-card';
        const art = document.createElement('div');
        art.className = 'room-card-preview';
        art.textContent = item.flag ? '🏠 🚩' : '🏠';
        const copyText = document.createElement('div');
        copyText.className = 'saved-card-copy';
        const name = document.createElement('strong');
        name.textContent = item.name;
        const description = document.createElement('small');
        description.textContent = `${item.companion.name}のお部屋 · ${item.items.length}個のアイテム`;
        const actions = document.createElement('div');
        actions.className = 'saved-card-actions';
        actions.append(makeCardButton('お部屋を開く', () => loadSavedRoom(item.id)), makeCardButton('削除', () => deleteSaved('room', item.id), 'delete-card'));
        copyText.append(name, description, actions);
        card.append(art, copyText);
        holder.appendChild(card);
    });
}

function makeCardButton(label, onClick, extraClass = '') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = extraClass;
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
}

function useSavedFlag(id) {
    if (!currentBeast) {
        showStatus('先に飲み物から魔獣を作ると、お部屋にフラッグを飾れます。');
        document.getElementById('welcomeScreen').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
    }
    const flag = savedFlags.find(item => item.id === id);
    if (!flag) return;
    if (document.getElementById('gameScreen').hidden) showGame();
    placeFlagInRoom(flag);
    showStatus(`「${flag.name}」をお部屋に飾ったよ。`);
    document.getElementById('gameScreen').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function deleteSaved(kind, id) {
    const stores = { beast: [BEAST_STORE_KEY, savedBeasts], flag: [FLAG_STORE_KEY, savedFlags], room: [ROOM_STORE_KEY, savedRooms] };
    const [key, list] = stores[kind];
    const next = list.filter(item => item.id !== id);
    if (!writeStore(key, next)) {
        showStatus('削除できませんでした。');
        return;
    }
    if (kind === 'beast') savedBeasts = next;
    if (kind === 'flag') savedFlags = next;
    if (kind === 'room') savedRooms = next;
    renderCollections();
    showStatus('コレクションから削除しました。');
}

function interactWithBeast(amount, message) {
    if (!currentBeast) return;
    currentBond = Math.min(100, currentBond + amount);
    renderGame();
    document.getElementById('bondMessage').textContent = currentBond === 100 ? 'とってもなかよし！お部屋でくつろいでいるよ。' : message;
}

function findRoomItem(id) {
    return currentRoomItems.find(item => item.id === id);
}

function onRoomPointerDown(event) {
    const object = event.target.closest('.room-object');
    if (!object || object.dataset.type === 'companion' || event.target.closest('.object-remove')) return;
    const item = findRoomItem(object.dataset.id);
    if (!item) return;
    activeDrag = { id: item.id, pointerId: event.pointerId };
    object.focus({ preventScroll: true });
    roomBoard.setPointerCapture(event.pointerId);
    event.preventDefault();
}

function onRoomPointerMove(event) {
    if (!activeDrag || activeDrag.pointerId !== event.pointerId) return;
    const item = findRoomItem(activeDrag.id);
    if (!item) return;
    const rect = roomBoard.getBoundingClientRect();
    item.x = Math.max(5, Math.min(95, ((event.clientX - rect.left) / rect.width) * 100));
    item.y = Math.max(7, Math.min(94, ((event.clientY - rect.top) / rect.height) * 100));
    const object = [...roomContent.children].find(element => element.dataset.id === item.id);
    if (object) {
        object.style.left = `${item.x}%`;
        object.style.top = `${item.y}%`;
    }
}

function onRoomPointerUp(event) {
    if (!activeDrag || activeDrag.pointerId !== event.pointerId) return;
    activeDrag = null;
}

function onRoomClick(event) {
    const remove = event.target.closest('[data-remove-id]');
    if (!remove) return;
    currentRoomItems = currentRoomItems.filter(item => item.id !== remove.dataset.removeId);
    renderRoom();
    updateFurnitureButtons();
}

function onRoomKeyDown(event) {
    const object = event.target.closest('.room-object');
    if (!object || object.dataset.type === 'companion') return;
    const item = findRoomItem(object.dataset.id);
    if (!item) return;
    const offsets = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] };
    if (offsets[event.key]) {
        item.x = Math.max(5, Math.min(95, item.x + offsets[event.key][0]));
        item.y = Math.max(7, Math.min(94, item.y + offsets[event.key][1]));
        object.style.left = `${item.x}%`;
        object.style.top = `${item.y}%`;
        event.preventDefault();
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
        currentRoomItems = currentRoomItems.filter(entry => entry.id !== item.id);
        renderRoom();
        updateFurnitureButtons();
        event.preventDefault();
    }
}

renderDrinkOptions();
renderFurnitureOptions();
renderCollections();
createButton.addEventListener('click', createSet);
enterRoomButton.addEventListener('click', enterRoom);
themeInput.addEventListener('input', () => {
    if (generatedBeast) clearGeneratedSet();
    updateCreateButton();
});
conditionsInput.addEventListener('input', () => {
    if (generatedBeast) clearGeneratedSet();
    updateCreateButton();
});
document.getElementById('newCreationButton').addEventListener('click', showWelcome);
document.getElementById('patButton').addEventListener('click', () => interactWithBeast(10, 'なでてもらって、うれしそう。'));
document.getElementById('playButton').addEventListener('click', () => interactWithBeast(16, 'いっしょに遊んで、もっと仲よしになったよ。'));
document.getElementById('saveBeastButton').addEventListener('click', saveBeast);
document.getElementById('saveFlagButton').addEventListener('click', saveFlag);
document.getElementById('saveRoomButton').addEventListener('click', saveRoom);
document.getElementById('flagNameInput').addEventListener('input', () => {
    if (!currentFlag || document.getElementById('gameScreen').hidden) return;
    currentFlag.name = document.getElementById('flagNameInput').value.trim() || currentFlag.name;
    document.getElementById('roomFlagCaption').textContent = `${currentFlag.name} · ${currentFlag.drink}`;
    const label = roomContent.querySelector('[data-type="flag"] .object-label');
    if (label) label.textContent = currentFlag.name;
});
document.getElementById('roomFlagNameInput').addEventListener('input', () => {
    if (!currentFlag) return;
    const value = document.getElementById('roomFlagNameInput').value.trim();
    if (value) currentFlag.name = value.slice(0, 40);
    document.getElementById('roomFlagCaption').textContent = `${currentFlag.name} · ${currentFlag.drink}`;
    const label = roomContent.querySelector('[data-type="flag"] .object-label');
    if (label) label.textContent = currentFlag.name;
});
roomBoard.addEventListener('pointerdown', onRoomPointerDown);
roomBoard.addEventListener('pointermove', onRoomPointerMove);
roomBoard.addEventListener('pointerup', onRoomPointerUp);
roomBoard.addEventListener('pointercancel', onRoomPointerUp);
roomContent.addEventListener('click', onRoomClick);
roomContent.addEventListener('keydown', onRoomKeyDown);
