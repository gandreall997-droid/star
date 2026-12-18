'use strict';

/*
 * RNG 뽑기 게임
 * - 시작 코인: 1,000
 * - 뽑기 비용: 무료
 * - 10번째 뽑기: 레어 이상 가중치 2배
 * - 포션 효과: 레어 이상 가중치 3배 또는 5배
 * - 포션 효과는 한 번에 하나만 적용됩니다.
 */
const STARTING_COINS = 1000;
const DRAW_COST = 0;
const STORAGE_KEY = 'lucky-draw-game-save-v1';
const REEL_ITEM_HEIGHT = 76;
const ROLL_DURATION = 2800;

const ITEMS = [
  { id: 'hyun', name: '현우', rarity: 'common', rarityName: '일반', image: 'hyun.jpg', chance: 30, sellPrice: 25 },
  { id: 'goat', name: '고트', rarity: 'common', rarityName: '일반', image: 'goat.jpg', chance: 25, sellPrice: 25 },
  { id: 'star', name: '별', rarity: 'rare', rarityName: '레어', image: 'star.jpg', chance: 10, sellPrice: 100 },
  { id: 'hakito', name: '하키토', rarity: 'rare', rarityName: '레어', image: 'hakito.jpg', chance: 8, sellPrice: 100 },
  { id: 'drum', name: '드럼통', rarity: 'rare', rarityName: '레어', image: 'drum.jpg', chance: 7.3, sellPrice: 100 },
  { id: 'L', name: 'L을 가져가', rarity: 'rare', rarityName: '레어', image: 'L.jpg', chance: 7, sellPrice: 100 },
  { id: 'X', name: '트위터', rarity: 'rare', rarityName: '레어', image: 'x.jpg', chance: 6, sellPrice: 100 },
  { id: 'hannam', name: '한남', rarity: 'mythic', rarityName: '신화', image: 'hannam.jpg', chance: 3, sellPrice: 100 },
  { id: 'dont', name: '날 키우지 말던가', rarity: 'mythic', rarityName: '신화', image: 'dont.jpg', chance: 3, sellPrice: 100 },
  { id: 'tiki', name: '티키 티키 퐁크', rarity: 'legendary', rarityName: '전설', image: 'tiki.jpg', chance: 0.2, sellPrice: 3000 },
  { id: 'jeong', name: '물만난정별', rarity: 'legendary', rarityName: '전설', image: 'jeong.jpg', chance: 0.2, sellPrice: 3000 },
  { id: 'owl', name: '부엉이', rarity: 'legendary', rarityName: '전설', image: 'owl.jpg', chance: 0.15, sellPrice: 3000 },
  { id: 'gohard', name: '릴고아', rarity: 'legendary', rarityName: '전설', image: 'gohard.jpg', chance: 0.15, sellPrice: 3000 }
];

const POTIONS = [
  { id: 'commonLuckPotion', name: '일반 행운 포션', icon: '🧪', description: '1분동안 행운 3배', multiplier: 3, durationMs: 60 * 1000, price: 1000 },
  { id: 'goodLuckPotion', name: '좋은 행운 포션', icon: '✨', description: '30초동안 행운 5배', multiplier: 5, durationMs: 30 * 1000, price: 2000 }
];

const INVENTORY_ITEMS = [...ITEMS, ...POTIONS];

const elements = {
  coinAmount: document.getElementById('coinAmount'),
  totalPulls: document.getElementById('totalPulls'),
  luckProgress: document.getElementById('luckProgress'),
  luckProgressText: document.getElementById('luckProgressText'),
  luckBanner: document.getElementById('luckBanner'),
  luckBannerText: document.getElementById('luckBannerText'),
  activeLuckStatus: document.getElementById('activeLuckStatus'),
  reelTrack: document.getElementById('reelTrack'),
  drawButton: document.getElementById('drawButton'),
  resultArea: document.getElementById('resultArea'),
  resultImage: document.getElementById('resultImage'),
  resultName: document.getElementById('resultName'),
  resultRarity: document.getElementById('resultRarity'),
  inventoryModal: document.getElementById('inventoryModal'),
  inventoryList: document.getElementById('inventoryList'),
  inventoryDetail: document.getElementById('inventoryDetail'),
  shopModal: document.getElementById('shopModal'),
  shopList: document.getElementById('shopList'),
  legendaryScene: document.getElementById('legendaryScene'),
  legendaryImage: document.getElementById('legendaryImage'),
  legendaryName: document.getElementById('legendaryName'),
  toast: document.getElementById('toast')
};

let gameState = loadGame();
let isSpinning = false;
let selectedItemId = null;
let toastTimer = null;

function makeEmptyInventory() {
  return Object.fromEntries(INVENTORY_ITEMS.map((item) => [item.id, 0]));
}

function loadGame() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || typeof saved !== 'object') {
      return { coins: STARTING_COINS, totalPulls: 0, inventory: makeEmptyInventory(), luckEffect: null };
    }

    const inventory = makeEmptyInventory();
    for (const item of INVENTORY_ITEMS) {
      const quantity = Number(saved.inventory?.[item.id] ?? 0);
      inventory[item.id] = Number.isFinite(quantity) ? Math.max(0, Math.floor(quantity)) : 0;
    }

    const coins = Number(saved.coins);
    const totalPulls = Number(saved.totalPulls);
    const savedEffect = saved.luckEffect;
    const potion = POTIONS.find((entry) => entry.id === savedEffect?.id);
    const expiresAt = Number(savedEffect?.expiresAt);
    const luckEffect = potion && Number.isFinite(expiresAt) && expiresAt > Date.now()
      ? { id: potion.id, expiresAt }
      : null;

    return {
      coins: Number.isFinite(coins) ? Math.max(0, Math.floor(coins)) : STARTING_COINS,
      totalPulls: Number.isFinite(totalPulls) ? Math.max(0, Math.floor(totalPulls)) : 0,
      inventory,
      luckEffect
    };
  } catch (error) {
    console.warn('저장 데이터를 불러오지 못했습니다.', error);
    return { coins: STARTING_COINS, totalPulls: 0, inventory: makeEmptyInventory(), luckEffect: null };
  }
}

function saveGame() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
  } catch (error) {
    console.warn('게임 저장에 실패했습니다.', error);
    showToast('저장 공간에 문제가 있어 진행 상황을 저장하지 못했어요.');
  }
}

function formatNumber(value) {
  return Math.floor(value).toLocaleString('ko-KR');
}

function getItem(itemId) {
  return ITEMS.find((item) => item.id === itemId) ?? null;
}

function getPotion(itemId) {
  return POTIONS.find((potion) => potion.id === itemId) ?? null;
}

function getActivePotion() {
  if (!gameState.luckEffect) return null;
  if (gameState.luckEffect.expiresAt <= Date.now()) {
    gameState.luckEffect = null;
    saveGame();
    return null;
  }
  return getPotion(gameState.luckEffect.id);
}

function getRemainingLuckMs() {
  if (!gameState.luckEffect) return 0;
  return Math.max(0, gameState.luckEffect.expiresAt - Date.now());
}

function formatTime(milliseconds) {
  const totalSeconds = Math.ceil(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0
    ? `${minutes}:${String(seconds).padStart(2, '0')}`
    : `${seconds}초`;
}

function updateLuckEffectUI() {
  const potion = getActivePotion();
  if (!potion) {
    elements.activeLuckStatus.hidden = true;
    elements.activeLuckStatus.textContent = '';
    return;
  }

  elements.activeLuckStatus.hidden = false;
  elements.activeLuckStatus.textContent = `${potion.icon} ${potion.name} 적용 중 · 행운 ${potion.multiplier}배 · ${formatTime(getRemainingLuckMs())} 남음`;
}

function updateMainUI() {
  elements.coinAmount.textContent = formatNumber(gameState.coins);
  elements.totalPulls.textContent = formatNumber(gameState.totalPulls);

  const progress = gameState.totalPulls % 10;
  const remaining = progress === 0 ? 10 : 10 - progress;
  elements.luckProgress.style.width = `${progress * 10}%`;
  elements.luckProgressText.textContent = progress === 9
    ? '다음 뽑기에서 행운 2배!'
    : `행운까지 ${remaining}회 남음`;

  const luckReady = progress === 9;
  elements.luckBanner.classList.toggle('ready', luckReady);
  elements.luckBannerText.textContent = luckReady
    ? '행운 2배 준비 완료'
    : `10번째 뽑기마다 행운 2배! (${remaining}회 남음)`;

  elements.drawButton.disabled = isSpinning;
  elements.drawButton.querySelector('.draw-button-main').textContent = isSpinning ? '✨ 뽑는 중...' : '🎁 무료 뽑기';
  elements.drawButton.querySelector('.draw-button-sub').textContent = '코인 소모 없음';
  updateLuckEffectUI();
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => elements.toast.classList.remove('show'), 2600);
}

function weightedRandomItem(luckMultiplier) {
  const weightedItems = ITEMS.map((item) => ({
    item,
    weight: item.rarity === 'legendary' ? item.chance * luckMultiplier : item.chance
  }));
  const totalWeight = weightedItems.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = Math.random() * totalWeight;

  for (const entry of weightedItems) {
    roll -= entry.weight;
    if (roll < 0) return entry.item;
  }
  return weightedItems[weightedItems.length - 1].item;
}

function pickVisualItem() {
  return ITEMS[Math.floor(Math.random() * ITEMS.length)];
}

function renderReel(winner) {
  const reelItems = Array.from({ length: 24 }, pickVisualItem);
  reelItems.push(winner);

  elements.reelTrack.style.transition = 'none';
  elements.reelTrack.style.transform = 'translateY(0)';
  elements.reelTrack.innerHTML = reelItems.map((item) =>
    `<div class="reel-item rarity-${item.rarity}">${escapeHTML(item.name)}</div>`
  ).join('');

  void elements.reelTrack.offsetHeight;
  const itemHeight = elements.reelTrack.querySelector('.reel-item')?.getBoundingClientRect().height || REEL_ITEM_HEIGHT;
  requestAnimationFrame(() => {
    elements.reelTrack.style.transition = `transform ${ROLL_DURATION}ms cubic-bezier(.10,.72,.08,1)`;
    elements.reelTrack.style.transform = `translateY(-${(reelItems.length - 1) * itemHeight}px)`;
  });
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function showRegularResult(item) {
  elements.resultArea.hidden = false;
  elements.resultImage.src = item.image;
  elements.resultImage.alt = item.name;
  elements.resultName.textContent = item.name;
  elements.resultName.className = `result-name rarity-${item.rarity}`;
  elements.resultRarity.textContent = item.rarityName;
  elements.resultRarity.className = `result-rarity rarity-${item.rarity}`;
}

function showLegendaryScene(item) {
  elements.legendaryImage.src = item.image;
  elements.legendaryImage.alt = item.name;
  elements.legendaryName.textContent = item.name;
  elements.legendaryScene.hidden = false;
}

function closeLegendaryScene() {
  elements.legendaryScene.hidden = true;
}

async function doDraw() {
  if (isSpinning) return;

  isSpinning = true;
  const nextPullNumber = gameState.totalPulls + 1;
  const useDoubleLuck = nextPullNumber % 10 === 0;
  const activePotion = getActivePotion();
  const potionMultiplier = activePotion ? activePotion.multiplier : 1;
  const totalLuckMultiplier = potionMultiplier * (useDoubleLuck ? 2 : 1);
  const winner = weightedRandomItem(totalLuckMultiplier);

  updateMainUI();
  elements.resultArea.hidden = true;

  if (useDoubleLuck) {
    elements.luckBanner.classList.add('ready');
    elements.luckBannerText.textContent = `✨ 행운 ${totalLuckMultiplier}배 발동! 레어 이상 아이템 가중치가 ${totalLuckMultiplier}배!`;
  }

  renderReel(winner);
  await new Promise((resolve) => window.setTimeout(resolve, ROLL_DURATION + 100));

  gameState.totalPulls = nextPullNumber;
  gameState.inventory[winner.id] = (gameState.inventory[winner.id] || 0) + 1;
  saveGame();

  isSpinning = false;
  updateMainUI();
  if (winner.rarity === 'legendary') {
    showLegendaryScene(winner);
  } else {
    showRegularResult(winner);
  }

  if (useDoubleLuck && activePotion) {
    showToast(`행운 ${totalLuckMultiplier}배 발동! ${winner.name} 획득!`);
  } else if (useDoubleLuck) {
    showToast(`10번째 행운 2배! ${winner.name} 획득!`);
  } else if (activePotion) {
    showToast(`${activePotion.name} 효과 적용! ${winner.name} 획득!`);
  } else {
    showToast(`${winner.name} 획득!`);
  }
}

function openModal(modal) {
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeModal(modal) {
  modal.hidden = true;
  if (elements.inventoryModal.hidden && elements.shopModal.hidden) {
    document.body.style.overflow = '';
  }
}

function renderInventory() {
  const ownedItems = INVENTORY_ITEMS.filter((item) => gameState.inventory[item.id] > 0);
  elements.inventoryList.innerHTML = '';

  if (ownedItems.length === 0) {
    elements.inventoryList.innerHTML = '<div class="inventory-empty">아직 보유한 아이템이 없어요.<br>무료 뽑기나 상점에서 아이템을 얻어보세요!</div>';
    selectedItemId = null;
    renderInventoryDetail(null);
    return;
  }

  if (!selectedItemId || gameState.inventory[selectedItemId] <= 0) {
    selectedItemId = ownedItems[0].id;
  }

  for (const item of ownedItems) {
    const isPotion = Boolean(getPotion(item.id));
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `inventory-item${item.id === selectedItemId ? ' selected' : ''}`;
    const artwork = isPotion
      ? `<span class="inventory-item-art potion-art">${item.icon}</span>`
      : `<img src="${item.image}" alt="${escapeHTML(item.name)}" />`;
    const secondaryLabel = isPotion ? '행운 포션' : item.rarityName;

    button.innerHTML = `
      ${artwork}
      <span class="inventory-item-copy">
        <span class="inventory-item-name ${isPotion ? 'rarity-potion' : `rarity-${item.rarity}`}">${escapeHTML(item.name)}</span>
        <span class="inventory-item-rarity">${secondaryLabel}</span>
      </span>
      <span class="inventory-quantity">x${formatNumber(gameState.inventory[item.id])}</span>
    `;
    button.addEventListener('click', () => {
      selectedItemId = item.id;
      renderInventory();
    });
    elements.inventoryList.appendChild(button);
  }

  renderInventoryDetail(INVENTORY_ITEMS.find((item) => item.id === selectedItemId) || null);
}

function renderInventoryDetail(item) {
  if (!item) {
    elements.inventoryDetail.className = 'inventory-detail';
    elements.inventoryDetail.innerHTML = `
      <div class="empty-detail-icon">✧</div>
      <p class="empty-detail-title">아이템을 선택해 주세요</p>
      <p class="empty-detail-copy">선택한 아이템의 정보가 여기에 표시됩니다.</p>
    `;
    return;
  }

  const quantity = gameState.inventory[item.id] || 0;
  const potion = getPotion(item.id);

  if (potion) {
    const activePotion = getActivePotion();
    const hasActiveEffect = Boolean(activePotion);
    const effectMessage = hasActiveEffect
      ? `${activePotion.name} 효과가 ${formatTime(getRemainingLuckMs())} 동안 남아 있어요. 끝난 뒤 사용할 수 있습니다.`
      : '현재 적용 중인 행운 효과가 없어 바로 사용할 수 있어요.';

    elements.inventoryDetail.className = 'inventory-detail has-item potion-detail';
    elements.inventoryDetail.innerHTML = `
      <div class="detail-potion-icon">${potion.icon}</div>
      <h3 class="detail-name rarity-potion">${escapeHTML(potion.name)}</h3>
      <p class="potion-description">${escapeHTML(potion.description)}</p>
      <div class="detail-stats">
        <div><span class="detail-stat-label">보유 수량</span><strong class="detail-stat-value">${formatNumber(quantity)}개</strong></div>
        <div><span class="detail-stat-label">행운 배수</span><strong class="detail-stat-value">${potion.multiplier}배</strong></div>
      </div>
      <p class="potion-effect-note">${escapeHTML(effectMessage)}</p>
      <button class="use-potion-button" id="useSelectedPotionButton" type="button" ${quantity <= 0 || hasActiveEffect ? 'disabled' : ''}>${hasActiveEffect ? '행운 효과 적용 중' : '포션 사용하기'}</button>
    `;
    document.getElementById('useSelectedPotionButton').addEventListener('click', () => usePotion(potion));
    return;
  }

  elements.inventoryDetail.className = 'inventory-detail has-item';
  elements.inventoryDetail.innerHTML = `
    <img class="detail-image" src="${item.image}" alt="${escapeHTML(item.name)}" />
    <h3 class="detail-name rarity-${item.rarity}">${escapeHTML(item.name)}</h3>
    <p class="detail-rarity rarity-${item.rarity}">${item.rarityName}</p>
    <div class="detail-stats">
      <div><span class="detail-stat-label">보유 수량</span><strong class="detail-stat-value">${formatNumber(quantity)}개</strong></div>
      <div><span class="detail-stat-label">1개 판매 가격</span><strong class="detail-stat-value">${formatNumber(item.sellPrice)} 코인</strong></div>
    </div>
    <button class="sell-button" id="sellSelectedButton" type="button" ${quantity <= 0 ? 'disabled' : ''}>1개 판매하기 · ${formatNumber(item.sellPrice)} 코인</button>
  `;
  document.getElementById('sellSelectedButton').addEventListener('click', () => sellOneItem(item));
}

function usePotion(potion) {
  if ((gameState.inventory[potion.id] || 0) <= 0) return;

  const activePotion = getActivePotion();
  if (activePotion) {
    showToast(`${activePotion.name} 효과가 끝난 뒤 다른 포션을 사용할 수 있어요.`);
    renderInventory();
    return;
  }

  gameState.inventory[potion.id] -= 1;
  gameState.luckEffect = {
    id: potion.id,
    expiresAt: Date.now() + potion.durationMs
  };
  saveGame();
  updateMainUI();
  renderInventory();
  showToast(`${potion.name} 사용! ${potion.description} 효과가 적용됐어요!`);
}

function buyPotion(potion) {
  if (gameState.coins < potion.price) {
    showToast(`코인이 부족해요! ${formatNumber(potion.price)} 코인이 필요해요.`);
    return;
  }

  gameState.coins -= potion.price;
  gameState.inventory[potion.id] = (gameState.inventory[potion.id] || 0) + 1;
  saveGame();
  updateMainUI();
  renderShop();
  showToast(`${potion.name} 구매 완료! 인벤토리에 추가됐어요.`);
}

function renderShop() {
  elements.shopList.innerHTML = '';

  for (const potion of POTIONS) {
    const card = document.createElement('article');
    card.className = 'shop-item-card';
    card.innerHTML = `
      <div class="shop-item-icon">${potion.icon}</div>
      <div class="shop-item-copy">
        <h3>${escapeHTML(potion.name)}</h3>
        <p>${escapeHTML(potion.description)}</p>
        <span class="shop-item-owned">보유 ${formatNumber(gameState.inventory[potion.id] || 0)}개</span>
      </div>
      <button class="shop-buy-button" type="button" data-potion-id="${potion.id}">구매 · ${formatNumber(potion.price)} 코인</button>
    `;
    elements.shopList.appendChild(card);
  }
}

function sellOneItem(item) {
  const quantity = gameState.inventory[item.id] || 0;
  if (quantity <= 0) return;

  if (item.rarity === 'legendary') {
    const confirmed = window.confirm('정말 판매하실 건가요?');
    if (!confirmed) return;
  }

  gameState.inventory[item.id] -= 1;
  gameState.coins += item.sellPrice;
  saveGame();
  updateMainUI();
  renderInventory();
  showToast(`${item.name} 1개를 판매해 ${formatNumber(item.sellPrice)} 코인을 얻었어요!`);
}

function setupEvents() {
  elements.drawButton.addEventListener('click', doDraw);

  document.getElementById('inventoryOpen').addEventListener('click', () => {
    renderInventory();
    openModal(elements.inventoryModal);
  });
  document.getElementById('inventoryClose').addEventListener('click', () => closeModal(elements.inventoryModal));
  elements.inventoryModal.addEventListener('click', (event) => {
    if (event.target === elements.inventoryModal) closeModal(elements.inventoryModal);
  });

  document.getElementById('shopOpen').addEventListener('click', () => {
    renderShop();
    openModal(elements.shopModal);
  });
  document.getElementById('shopClose').addEventListener('click', () => closeModal(elements.shopModal));
  elements.shopList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-potion-id]');
    if (!button) return;
    const potion = getPotion(button.dataset.potionId);
    if (potion) buyPotion(potion);
  });
  elements.shopModal.addEventListener('click', (event) => {
    if (event.target === elements.shopModal) closeModal(elements.shopModal);
  });

  document.getElementById('legendaryClose').addEventListener('click', closeLegendaryScene);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!elements.inventoryModal.hidden) closeModal(elements.inventoryModal);
      if (!elements.shopModal.hidden) closeModal(elements.shopModal);
      if (!elements.legendaryScene.hidden) closeLegendaryScene();
    }
  });
}

setupEvents();
updateMainUI();

// 포션 지속시간은 실제 시간 기준입니다. 페이지를 닫아도 저장된 종료 시각을 기준으로 계산합니다.
window.setInterval(() => {
  const hadEffect = Boolean(gameState.luckEffect);
  const potion = getActivePotion();
  if (hadEffect && !potion) {
    updateMainUI();
    if (!elements.inventoryModal.hidden) renderInventory();
    showToast('행운 포션 효과가 끝났어요.');
  } else if (potion) {
    updateLuckEffectUI();
    if (!elements.inventoryModal.hidden && selectedItemId && getPotion(selectedItemId)) {
      const useButton = document.getElementById('useSelectedPotionButton');
      if (useButton && useButton.disabled) {
        const note = elements.inventoryDetail.querySelector('.potion-effect-note');
        if (note) note.textContent = `${potion.name} 효과가 ${formatTime(getRemainingLuckMs())} 동안 남아 있어요. 끝난 뒤 사용할 수 있습니다.`;
      }
    }
  }
}, 250);
