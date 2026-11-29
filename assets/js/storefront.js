/* =====================================================================
   REFAME MASTER STOREFRONT ENGINE (assets/js/storefront.js)
   Reads window.PLATFORM_CONFIG from each platform HTML page.
   ===================================================================== */

document.addEventListener('DOMContentLoaded', function () {
  // 1. GLOBAL STORE SETTINGS (Change once here for all platforms)
  const WHATSAPP_NUMBER = '923212703615'; // Apna WhatsApp number international format mein likhein
  const USD_EXCHANGE_RATE = 276.72; // 1 USD = 276.72 PKR

  // 2. LOAD PLATFORM CONFIG FROM CURRENT PAGE
  const PLATFORM_CONFIG = window.PLATFORM_CONFIG;
  if (!PLATFORM_CONFIG || !Array.isArray(PLATFORM_CONFIG.services)) {
    console.error('Refame Error: window.PLATFORM_CONFIG is missing on this page.');
    return;
  }

  const SERVICES = PLATFORM_CONFIG.services;
  const STORAGE_KEY = `refame_${PLATFORM_CONFIG.key}_receipts`;

  // 3. STATE & DOM REFERENCES
  let selectedIndex = 0;
  let currentCurrency = 'PKR';
  let searchQuery = '';
  let currentReceiptDataUrl = '';
  let currentReceiptFilename = `Refame-${PLATFORM_CONFIG.shortCode}-Receipt.png`;

  const $ = (id) => document.getElementById(id);
  const getSelectedService = () => SERVICES[selectedIndex];
  const hasFixedPrice = (service) => typeof service.pricePKR === 'number' && !isNaN(service.pricePKR);

  const swipeTrack = $('services-swipe-track');
  const swipeLeftBtn = $('swipe-left-btn');
  const swipeRightBtn = $('swipe-right-btn');
  const carouselArrowsWrap = $('carousel-arrows-wrap');
  const tableWrapper = $('services-table-wrapper');
  const tableBody = $('services-table-body');
  const btnViewCards = $('btn-view-cards');
  const btnViewTable = $('btn-view-table');

  const searchInput = $('service-search-input');
  const clearSearchBtn = $('clear-search-btn');
  const searchBarIcon = $('search-bar-icon');

  const btnCurrPkr = $('btn-curr-pkr');
  const btnCurrUsd = $('btn-curr-usd');

  const formSelectedIcon = $('form-selected-icon');
  const formSelectedName = $('form-selected-name');
  const formSelectedRate = $('form-selected-rate');
  const formSelectedLimits = $('form-selected-limits');

  const dynamicLinkLabel = $('dynamic-link-label');
  const targetLinkInput = $('target-link-input');
  const btnPasteLink = $('btn-paste-link');
  const linkErrorMsg = $('link-error-msg');

  const quantityInput = $('quantity-input');
  const btnQtyMinus = $('btn-qty-minus');
  const btnQtyPlus = $('btn-qty-plus');
  const qtyRangeHint = $('qty-range-hint');
  const qtyErrorMsg = $('qty-error-msg');
  const qtyPresetsContainer = $('qty-presets-container');

  const clientNameInput = $('client-name-input');
  const checkoutTotalPrimary = $('checkout-total-primary');
  const checkoutTotalSecondary = $('checkout-total-secondary');

  const summaryServiceName = $('summary-service-name');
  const summaryUnitRate = $('summary-unit-rate');
  const summaryTargetLink = $('summary-target-link');
  const summaryQuantity = $('summary-quantity');
  const summaryTotal = $('summary-total');

  const mobileStickyBar = $('mobile-sticky-bar');
  const mobileBarPkg = $('mobile-bar-pkg');
  const mobileBarTotal = $('mobile-bar-total');

  const orderForm = $('platform-order-form');
  const receiptModalEl = $('receiptCheckoutModal');
  const generatedReceiptImg = $('generated-receipt-img');
  const btnDownloadPng = $('btn-download-png');
  const btnSendWhatsapp = $('btn-send-whatsapp');
  const footerWhatsappLink = $('footer-whatsapp-link');

  const recentReceiptsCard = $('recent-receipts-card');
  const recentReceiptsList = $('recent-receipts-list');
  const clearHistoryBtn = $('clear-history-btn');

  // 4. HYDRATE PLATFORM IDENTITY & ACTIVE SIDEBAR LINK
  function hydratePlatformIdentity() {
    $('nav-platform-icon').className = `bi ${PLATFORM_CONFIG.icon}`;
    $('nav-platform-name').textContent = PLATFORM_CONFIG.name;
    $('ui-page-title').textContent = PLATFORM_CONFIG.pageTitle;
    $('ui-page-subtitle').textContent = PLATFORM_CONFIG.pageSubtitle;
    $('ui-breadcrumb-platform').textContent = PLATFORM_CONFIG.name;
    $('ui-step1-title').textContent = `1. Select ${PLATFORM_CONFIG.name} Package`;
    $('ui-step1-subtitle').textContent = `Choose from ${SERVICES.length} high-retention packages below`;
    $('ui-public-switch-label').innerHTML = PLATFORM_CONFIG.publicConfirmText;
    $('summary-platform').innerHTML = `<i class="bi ${PLATFORM_CONFIG.icon} me-1"></i> ${PLATFORM_CONFIG.name}`;
    $('footer-platform-link').textContent = PLATFORM_CONFIG.name;
    if (PLATFORM_CONFIG.pageFile) {
      $('footer-platform-link').href = PLATFORM_CONFIG.pageFile;
    }

    searchInput.placeholder = PLATFORM_CONFIG.searchPlaceholder;
    linkErrorMsg.innerHTML = `<i class="bi bi-exclamation-circle-fill me-1"></i> ${PLATFORM_CONFIG.linkErrorText}`;
    footerWhatsappLink.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Assalam-o-Alaikum Refame! I want to inquire about ${PLATFORM_CONFIG.name} growth services.`)}`;

    document.querySelectorAll('#sidebar-platform-list .sidebar-menu-link').forEach(link => {
      link.classList.toggle('active', link.dataset.navPlatform === PLATFORM_CONFIG.key);
    });
  }

  // 5. FORMATTING & CURRENCY HELPERS
  const formatNumber = (num) => Number(num).toLocaleString('en-US');

  function formatAmount(pkrAmount, currency = currentCurrency) {
    if (currency === 'USD') {
      return `$${(pkrAmount / USD_EXCHANGE_RATE).toFixed(2)} USD`;
    }
    const cleanPkr = Number(pkrAmount.toFixed(2));
    return `${cleanPkr.toLocaleString('en-US', { maximumFractionDigits: 2 })} PKR`;
  }

  const formatUnitRate = (service, currency = currentCurrency) =>
    hasFixedPrice(service)
      ? `${service.unitLabel} = ${formatAmount(service.pricePKR, currency)}`
      : 'Ask Rate on WhatsApp';

  const calculateTotalPKR = (service, qty) =>
    hasFixedPrice(service)
      ? (Math.max(0, Number(qty) || 0) / service.unit) * service.pricePKR
      : null;

  function triggerPopAnimation(el) {
    if (!el) return;
    el.classList.remove('price-updated');
    void el.offsetWidth;
    el.classList.add('price-updated');
  }

  // 6. PACKAGE CARDS & RATE TABLE RENDERING
  function renderPackages() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = SERVICES
      .map((srv, idx) => ({ srv, idx }))
      .filter(({ srv }) =>
        srv.name.toLowerCase().includes(q) ||
        srv.category.toLowerCase().includes(q)
      );

    if (filtered.length === 0) {
      swipeTrack.innerHTML = `
        <div class="card border-light p-4 text-center w-100 mb-0">
          <div class="text-muted-green fw-bold">No ${PLATFORM_CONFIG.name} package matched "${searchQuery}".</div>
        </div>`;
      tableBody.innerHTML = `
        <tr>
          <td colspan="7" class="text-center py-4 text-muted-green fw-bold">No package matched "${searchQuery}".</td>
        </tr>`;
      updateCarouselArrowState();
      return;
    }

    swipeTrack.innerHTML = filtered.map(({ srv, idx }, staggerIdx) => {
      const isActive = idx === selectedIndex;
      return `
        <div class="service-select-card ${isActive ? 'active' : ''}"
             data-card-index="${idx}"
             style="--stagger-i: ${Math.min(staggerIdx, 8)}"
             role="button"
             tabindex="0"
             aria-pressed="${isActive}">
          <div>
            <div class="service-card-top">
              <div class="service-card-icon"><i class="bi ${srv.icon}"></i></div>
              <span class="service-card-tag">${isActive ? '✓ Selected' : srv.category}</span>
            </div>
            <div class="service-card-title">${srv.name}</div>
          </div>
          <div>
            <div class="service-card-price">${formatUnitRate(srv)}</div>
            <div class="service-card-meta">
              <span>Min: ${formatNumber(srv.min)}</span>
              <span>Max: ${srv.maxLabel}</span>
            </div>
          </div>
        </div>`;
    }).join('');

    tableBody.innerHTML = filtered.map(({ srv, idx }) => {
      const isActive = idx === selectedIndex;
      return `
        <tr class="${isActive ? 'table-row-active' : ''}" data-row-index="${idx}" style="cursor: pointer;">
          <td>
            <div class="table-user-cell">
              <div class="table-pkg-icon"><i class="bi ${srv.icon}"></i></div>
              <div class="table-user-name text-wrap" style="max-width: 280px;">${srv.name}</div>
            </div>
          </td>
          <td><span class="text-muted-green fs-xs fw-bold">${srv.category}</span></td>
          <td class="table-amount">${formatUnitRate(srv)}</td>
          <td>${formatNumber(srv.min)}</td>
          <td>${srv.maxLabel}</td>
          <td><span class="badge-table success">Instant</span></td>
          <td class="text-end">
            <button type="button" class="btn-custom btn-custom-sm ${isActive ? 'btn-custom-secondary' : 'btn-custom-primary'}">
              ${isActive ? 'Selected' : 'Select'}
            </button>
          </td>
        </tr>`;
    }).join('');

    updateCarouselArrowState();
  }

  function syncActivePackageClasses() {
    swipeTrack.querySelectorAll('.service-select-card').forEach(card => {
      const idx = Number(card.dataset.cardIndex);
      const isActive = idx === selectedIndex;
      card.classList.toggle('active', isActive);
      card.setAttribute('aria-pressed', String(isActive));
      const tag = card.querySelector('.service-card-tag');
      if (tag) tag.textContent = isActive ? '✓ Selected' : SERVICES[idx].category;
      if (isActive) {
        card.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      }
    });

    tableBody.querySelectorAll('tr[data-row-index]').forEach(row => {
      const idx = Number(row.dataset.rowIndex);
      const isActive = idx === selectedIndex;
      row.classList.toggle('table-row-active', isActive);
      const btn = row.querySelector('button');
      if (btn) {
        btn.className = `btn-custom btn-custom-sm ${isActive ? 'btn-custom-secondary' : 'btn-custom-primary'}`;
        btn.textContent = isActive ? 'Selected' : 'Select';
      }
    });
  }

  swipeTrack.addEventListener('click', (e) => {
    if (hasDragged) return;
    const card = e.target.closest('.service-select-card');
    if (card) selectServiceByIndex(Number(card.dataset.cardIndex));
  });

  swipeTrack.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest('.service-select-card');
      if (card) {
        e.preventDefault();
        selectServiceByIndex(Number(card.dataset.cardIndex));
      }
    }
  });

  tableBody.addEventListener('click', (e) => {
    const row = e.target.closest('tr[data-row-index]');
    if (row) {
      selectServiceByIndex(Number(row.dataset.rowIndex));
      $('order-configurator-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  btnViewCards.addEventListener('click', () => {
    btnViewCards.classList.add('active');
    btnViewTable.classList.remove('active');
    swipeTrack.classList.remove('d-none');
    carouselArrowsWrap.classList.remove('d-none');
    tableWrapper.classList.add('d-none');
  });

  btnViewTable.addEventListener('click', () => {
    btnViewTable.classList.add('active');
    btnViewCards.classList.remove('active');
    tableWrapper.classList.remove('d-none');
    swipeTrack.classList.add('d-none');
    carouselArrowsWrap.classList.add('d-none');
  });

  // 7. SELECT SERVICE & CONFIGURATOR UPDATES
  function selectServiceByIndex(idx) {
    if (idx < 0 || idx >= SERVICES.length) return;
    selectedIndex = idx;
    const srv = getSelectedService();

    syncActivePackageClasses();

    formSelectedIcon.className = `bi ${srv.icon}`;
    formSelectedName.textContent = srv.name;
    formSelectedRate.textContent = formatUnitRate(srv);
    formSelectedLimits.textContent = `Min: ${formatNumber(srv.min)} • Max: ${srv.maxLabel}`;

    dynamicLinkLabel.innerHTML = `${srv.linkLabel} <span class="text-danger">*</span>`;
    targetLinkInput.placeholder = srv.linkPlaceholder;

    quantityInput.min = srv.min;
    quantityInput.step = srv.step;
    if (srv.max !== null) {
      quantityInput.max = srv.max;
    } else {
      quantityInput.removeAttribute('max');
    }
    quantityInput.value = srv.defaultQty;
    qtyRangeHint.textContent = `Min: ${formatNumber(srv.min)} | Max: ${srv.maxLabel}`;

    validateQuantity(false);
    renderPresetChips();
    updateLiveSummary(true);
  }

  function renderPresetChips() {
    const srv = getSelectedService();
    const currentQty = Number(quantityInput.value);
    qtyPresetsContainer.innerHTML = srv.presets.map(preset => `
      <button type="button" class="qty-chip ${currentQty === preset ? 'active' : ''}" data-preset="${preset}">
        +${formatNumber(preset)}
      </button>
    `).join('');
  }

  function syncActivePresetChips() {
    const currentQty = Number(quantityInput.value);
    qtyPresetsContainer.querySelectorAll('.qty-chip').forEach(chip => {
      chip.classList.toggle('active', Number(chip.dataset.preset) === currentQty);
    });
  }

  qtyPresetsContainer.addEventListener('click', (e) => {
    const chip = e.target.closest('.qty-chip');
    if (!chip) return;
    quantityInput.value = Number(chip.dataset.preset);
    validateQuantity(false);
    syncActivePresetChips();
    updateLiveSummary(true);
  });

  btnQtyMinus.addEventListener('click', () => {
    const srv = getSelectedService();
    const curr = Number(quantityInput.value) || srv.min;
    quantityInput.value = Math.max(srv.min, curr - srv.step);
    validateQuantity(false);
    syncActivePresetChips();
    updateLiveSummary(true);
  });

  btnQtyPlus.addEventListener('click', () => {
    const srv = getSelectedService();
    const curr = Number(quantityInput.value) || srv.min;
    let next = curr + srv.step;
    if (srv.max !== null) next = Math.min(srv.max, next);
    quantityInput.value = next;
    validateQuantity(false);
    syncActivePresetChips();
    updateLiveSummary(true);
  });

  btnPasteLink.addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        targetLinkInput.value = text.trim();
        validateLink(false);
        updateLiveSummary(false);
      }
    } catch {
      targetLinkInput.focus();
    }
  });

  // 8. LIVE SUMMARY & VALIDATION
  function updateLiveSummary(animatePrice = false) {
    const srv = getSelectedService();
    const qty = Number(quantityInput.value) || 0;
    const totalPKR = calculateTotalPKR(srv, qty);
    const altCurrency = currentCurrency === 'PKR' ? 'USD' : 'PKR';
    const fixed = hasFixedPrice(srv);

    const primaryFormatted = fixed ? formatAmount(totalPKR, currentCurrency) : 'Ask on WhatsApp';
    const secondaryFormatted = fixed ? `≈ ${formatAmount(totalPKR, altCurrency)}` : 'Confirm rate on WhatsApp';

    formSelectedRate.textContent = formatUnitRate(srv, currentCurrency);
    checkoutTotalPrimary.textContent = primaryFormatted;
    checkoutTotalSecondary.textContent = secondaryFormatted;

    summaryServiceName.textContent = srv.name;
    summaryUnitRate.textContent = formatUnitRate(srv, currentCurrency);
    summaryTargetLink.textContent = targetLinkInput.value.trim() || 'Not entered yet';
    summaryQuantity.textContent = formatNumber(qty);
    summaryTotal.textContent = primaryFormatted;

    mobileBarPkg.textContent = srv.name;
    mobileBarTotal.textContent = primaryFormatted;

    if (animatePrice) {
      triggerPopAnimation(checkoutTotalPrimary);
      triggerPopAnimation(summaryTotal);
    }
  }

  function validateLink(showError = true) {
    const val = targetLinkInput.value.trim();
    const isValid = typeof PLATFORM_CONFIG.validateLinkFn === 'function'
      ? PLATFORM_CONFIG.validateLinkFn(val)
      : val.length >= 3;

    if (!isValid && showError) {
      targetLinkInput.classList.add('is-invalid-custom');
      linkErrorMsg.classList.remove('d-none');
    } else {
      targetLinkInput.classList.remove('is-invalid-custom');
      linkErrorMsg.classList.add('d-none');
    }
    return isValid;
  }

  function validateQuantity(showError = true) {
    const srv = getSelectedService();
    const qty = Number(quantityInput.value);
    const minOk = !isNaN(qty) && qty >= srv.min;
    const maxOk = srv.max === null || qty <= srv.max;
    const isValid = minOk && maxOk;

    if (!isValid && showError) {
      quantityInput.classList.add('is-invalid-custom');
      const maxMsg = srv.max === null ? 'Unlimited' : formatNumber(srv.max);
      qtyErrorMsg.innerHTML = `<i class="bi bi-exclamation-circle-fill me-1"></i> Enter a quantity between ${formatNumber(srv.min)} and ${maxMsg}.`;
      qtyErrorMsg.classList.remove('d-none');
    } else {
      quantityInput.classList.remove('is-invalid-custom');
      qtyErrorMsg.classList.add('d-none');
    }
    return isValid;
  }

  // 9. HIGH-DPI PNG RECEIPT GENERATOR
  function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function wrapText(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let currentLine = words[0] || '';
    for (let i = 1; i < words.length; i++) {
      const testLine = currentLine + ' ' + words[i];
      if (ctx.measureText(testLine).width <= maxWidth) {
        currentLine = testLine;
      } else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }
    lines.push(currentLine);
    return lines;
  }

  function breakLongString(ctx, str, maxWidth) {
    if (ctx.measureText(str).width <= maxWidth) return [str];
    const lines = [];
    let current = '';
    for (const char of str) {
      if (ctx.measureText(current + char).width > maxWidth) {
        lines.push(current);
        current = char;
      } else {
        current += char;
      }
    }
    if (current) lines.push(current);
    return lines.slice(0, 2);
  }

  function generateOrderReceiptPNG(order) {
    const canvas = $('receipt-canvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#F4F6F5';
    ctx.fillRect(0, 0, W, H);

    const pad = 44;
    const cardW = W - pad * 2;
    const cardH = H - pad * 2;
    roundRect(ctx, pad, pad, cardW, cardH, 36);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#E2E9E5';
    ctx.stroke();

    ctx.save();
    roundRect(ctx, pad, pad, cardW, 250, 36);
    ctx.clip();
    const grad = ctx.createLinearGradient(pad, pad, pad + cardW, pad + 250);
    grad.addColorStop(0, '#051C12');
    grad.addColorStop(1, '#093825');
    ctx.fillStyle = grad;
    ctx.fillRect(pad, pad, cardW, 250);

    ctx.beginPath();
    ctx.arc(pad + cardW - 40, pad + 30, 140, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(180, 241, 5, 0.08)';
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#B4F105';
    ctx.font = '800 44px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('✱ REFAME', pad + 48, pad + 88);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.font = '600 22px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('FAME ON DEMAND • OFFICIAL ORDER SLIP', pad + 48, pad + 126);

    const badgeText = `ORDER ID: #${order.serviceId}`;
    ctx.font = '800 24px "Plus Jakarta Sans", Arial, sans-serif';
    const badgeW = ctx.measureText(badgeText).width + 44;
    roundRect(ctx, pad + 48, pad + 158, badgeW, 52, 26);
    ctx.fillStyle = '#B4F105';
    ctx.fill();

    ctx.fillStyle = '#051C12';
    ctx.fillText(badgeText, pad + 70, pad + 192);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 21px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(order.refCode, pad + cardW - 48, pad + 176);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.font = '500 18px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(order.timestamp, pad + cardW - 48, pad + 204);
    ctx.textAlign = 'left';

    let y = pad + 305;
    const innerX = pad + 48;
    const innerW = cardW - 96;

    function drawDetailBox(label, valueLines) {
      const boxH = valueLines.length > 1 ? 116 : 86;
      roundRect(ctx, innerX, y, innerW, boxH, 18);
      ctx.fillStyle = '#F8FAF9';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#E6ECE9';
      ctx.stroke();

      ctx.fillStyle = '#6C7E75';
      ctx.font = '700 17px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(label.toUpperCase(), innerX + 24, y + 32);

      ctx.fillStyle = '#0B130F';
      ctx.font = '700 23px "Plus Jakarta Sans", Arial, sans-serif';
      valueLines.forEach((line, idx) => {
        ctx.fillText(line, innerX + 24, y + 64 + idx * 30);
      });

      y += boxH + 18;
    }

    drawDetailBox('Platform & Client', [`${order.platformName}  •  ${order.clientName}`]);

    ctx.font = '700 23px "Plus Jakarta Sans", Arial, sans-serif';
    const serviceLines = wrapText(ctx, order.serviceName, innerW - 48).slice(0, 2);
    drawDetailBox('Selected Package', serviceLines);

    ctx.font = '700 22px "Plus Jakarta Sans", Arial, sans-serif';
    const linkLines = breakLongString(ctx, order.link, innerW - 48);
    drawDetailBox(order.linkLabel, linkLines);

    drawDetailBox('Order Quantity & Rate', [
      `${formatNumber(order.quantity)}   (${order.unitRateDisplay})`
    ]);

    y += 10;
    roundRect(ctx, innerX, y, innerW, 136, 24);
    ctx.fillStyle = '#051C12';
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.font = '700 18px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('TOTAL PAYABLE AMOUNT', innerX + 28, y + 44);

    ctx.fillStyle = '#B4F105';
    ctx.font = '800 42px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(order.totalPrimaryDisplay, innerX + 28, y + 98);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.font = '600 20px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(order.totalAltDisplay, innerX + innerW - 28, y + 92);
    ctx.textAlign = 'left';

    const footerY = pad + cardH - 40;
    ctx.strokeStyle = '#E6ECE9';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(innerX, footerY - 38);
    ctx.lineTo(innerX + innerW, footerY - 38);
    ctx.stroke();

    ctx.fillStyle = '#6C7E75';
    ctx.font = '600 18px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Send this receipt image on WhatsApp to confirm & start your order.', W / 2, footerY);
    ctx.textAlign = 'left';

    return canvas.toDataURL('image/png');
  }

  // 10. RECENT RECEIPTS HISTORY (LOCAL STORAGE)
  function getSavedReceipts() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function saveReceiptToHistory(order) {
    const existing = getSavedReceipts();
    existing.unshift(order);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing.slice(0, 5)));
    renderRecentReceipts();
  }

  function renderRecentReceipts() {
    const list = getSavedReceipts();
    if (list.length === 0) {
      recentReceiptsCard.classList.add('d-none');
      return;
    }
    recentReceiptsCard.classList.remove('d-none');
    recentReceiptsList.innerHTML = list.map((item, idx) => `
      <div class="transaction-item">
        <div class="transaction-icon bg-forest-light text-lime">
          <i class="bi bi-receipt"></i>
        </div>
        <div class="transaction-info">
          <div class="transaction-name">${item.serviceName}</div>
          <div class="transaction-date">${formatNumber(item.quantity)} • ${item.totalPrimaryDisplay}</div>
        </div>
        <button type="button" class="btn-custom btn-custom-light btn-custom-sm flex-shrink-0 ms-2" data-history-idx="${idx}">
          <i class="bi bi-eye"></i> View
        </button>
      </div>
    `).join('');
  }

  recentReceiptsList.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-history-idx]');
    if (!btn) return;
    const order = getSavedReceipts()[Number(btn.dataset.historyIdx)];
    if (order) openReceiptModal(order, false);
  });

  clearHistoryBtn.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    renderRecentReceipts();
  });

  // 11. MODAL, DOWNLOAD & WHATSAPP CHECKOUT
  let receiptModalInstance = null;
  function getReceiptModal() {
    if (!receiptModalInstance && window.bootstrap) {
      receiptModalInstance = new bootstrap.Modal(receiptModalEl);
    }
    return receiptModalInstance;
  }

  function triggerImageDownload(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function openReceiptModal(order, autoDownload = true) {
    currentReceiptDataUrl = generateOrderReceiptPNG(order);
    currentReceiptFilename = `Refame-${PLATFORM_CONFIG.shortCode}-${order.refCode}.png`;

    generatedReceiptImg.src = currentReceiptDataUrl;

    const waText = [
      `*New ${order.platformName} Order — Refame*`,
      `• *Package:* ${order.serviceName}`,
      `• *${order.linkLabel}:* ${order.link}`,
      `• *Quantity:* ${formatNumber(order.quantity)}`,
      `• *Total:* ${order.totalPrimaryDisplay} (${order.totalAltDisplay})`,
      ``,
      `_(I have downloaded the official receipt image and am attaching it below)_`
    ].join('\n');

    btnSendWhatsapp.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;
    const modal = getReceiptModal();
    if (modal) modal.show();

    if (autoDownload) {
      setTimeout(() => {
        triggerImageDownload(currentReceiptDataUrl, currentReceiptFilename);
      }, 350);
    }
  }

  btnDownloadPng.addEventListener('click', () => {
    if (currentReceiptDataUrl) {
      triggerImageDownload(currentReceiptDataUrl, currentReceiptFilename);
    }
  });

  // 12. FORM SUBMIT
  orderForm.addEventListener('submit', function (e) {
    e.preventDefault();
    const isLinkOk = validateLink(true);
    const isQtyOk = validateQuantity(true);
    if (!isLinkOk || !isQtyOk) {
      const firstError = !isLinkOk ? targetLinkInput : quantityInput;
      firstError.focus();
      return;
    }

    const srv = getSelectedService();
    const qty = Number(quantityInput.value);
    const fixed = hasFixedPrice(srv);
    const totalPKR = calculateTotalPKR(srv, qty);
    const altCurrency = currentCurrency === 'PKR' ? 'USD' : 'PKR';
    const now = new Date();
    const timestamp = now.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }) + ' • ' + now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });

    const orderObj = {
      platformName: PLATFORM_CONFIG.name,
      serviceId: srv.id,
      refCode: 'REF-' + Math.floor(100000 + Math.random() * 900000),
      timestamp: timestamp,
      clientName: clientNameInput.value.trim() || 'Valued Client',
      serviceName: srv.name,
      linkLabel: srv.linkLabel,
      link: targetLinkInput.value.trim(),
      quantity: qty,
      unitRateDisplay: formatUnitRate(srv, currentCurrency),
      totalPrimaryDisplay: fixed ? formatAmount(totalPKR, currentCurrency) : 'Ask on WhatsApp',
      totalAltDisplay: fixed ? `≈ ${formatAmount(totalPKR, altCurrency)}` : 'Confirm rate on WhatsApp'
    };

    saveReceiptToHistory(orderObj);
    openReceiptModal(orderObj, true);
  });

  // 13. LIVE INPUTS, SEARCH, DRAG-SWIPE, CURRENCY & RESPONSIVE OBSERVERS
  targetLinkInput.addEventListener('input', () => {
    validateLink(false);
    updateLiveSummary(false);
  });

  quantityInput.addEventListener('input', () => {
    validateQuantity(false);
    syncActivePresetChips();
    updateLiveSummary(true);
  });

  let searchDebounceTimer = null;
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    searchBarIcon.className = searchQuery.length > 0 ? 'bi bi-x-lg' : 'bi bi-search';
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(renderPackages, 110);
  });

  clearSearchBtn.addEventListener('click', () => {
    if (searchQuery.length > 0) {
      searchQuery = '';
      searchInput.value = '';
      searchBarIcon.className = 'bi bi-search';
      renderPackages();
    } else {
      searchInput.focus();
    }
  });

  function updateCarouselArrowState() {
    const maxScroll = swipeTrack.scrollWidth - swipeTrack.clientWidth;
    swipeLeftBtn.disabled = swipeTrack.scrollLeft <= 4;
    swipeRightBtn.disabled = maxScroll <= 4 || swipeTrack.scrollLeft >= maxScroll - 4;
  }

  swipeTrack.addEventListener('scroll', updateCarouselArrowState, { passive: true });
  window.addEventListener('resize', updateCarouselArrowState, { passive: true });

  swipeLeftBtn.addEventListener('click', () => {
    swipeTrack.scrollBy({ left: -270, behavior: 'smooth' });
  });
  swipeRightBtn.addEventListener('click', () => {
    swipeTrack.scrollBy({ left: 270, behavior: 'smooth' });
  });

  let isDown = false;
  let hasDragged = false;
  let startX = 0;
  let scrollLeftStart = 0;

  swipeTrack.addEventListener('mousedown', (e) => {
    isDown = true;
    hasDragged = false;
    startX = e.pageX - swipeTrack.offsetLeft;
    scrollLeftStart = swipeTrack.scrollLeft;
  });
  window.addEventListener('mouseup', () => {
    isDown = false;
    swipeTrack.classList.remove('is-dragging');
    setTimeout(() => { hasDragged = false; }, 50);
  });
  swipeTrack.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    const x = e.pageX - swipeTrack.offsetLeft;
    const walk = (x - startX) * 1.4;
    if (Math.abs(walk) > 6) {
      hasDragged = true;
      swipeTrack.classList.add('is-dragging');
    }
    e.preventDefault();
    swipeTrack.scrollLeft = scrollLeftStart - walk;
  });

  function setCurrency(curr) {
    if (currentCurrency === curr) return;
    currentCurrency = curr;
    btnCurrPkr.classList.toggle('active', curr === 'PKR');
    btnCurrUsd.classList.toggle('active', curr === 'USD');
    renderPackages();
    updateLiveSummary(true);
  }

  btnCurrPkr.addEventListener('click', () => setCurrency('PKR'));
  btnCurrUsd.addEventListener('click', () => setCurrency('USD'));

  const checkoutCtaBox = $('checkout-cta-box');
  if ('IntersectionObserver' in window && checkoutCtaBox && mobileStickyBar) {
    const ctaObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        mobileStickyBar.classList.toggle('visible', !entry.isIntersecting);
      });
    }, { threshold: 0.15 });
    ctaObserver.observe(checkoutCtaBox);
  }

  const sidebar = $('sidebar');
  const mobileToggleBtn = $('sidebar-toggle');
  const desktopToggleBtn = $('desktop-sidebar-toggle');

  const overlay = document.createElement('div');
  overlay.className = 'sidebar-overlay';
  document.body.appendChild(overlay);

  if (mobileToggleBtn && sidebar) {
    mobileToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sidebar.classList.toggle('show');
      overlay.classList.toggle('show', sidebar.classList.contains('show'));
    });
    overlay.addEventListener('click', () => {
      sidebar.classList.remove('show');
      overlay.classList.remove('show');
    });
  }

  if (desktopToggleBtn) {
    desktopToggleBtn.addEventListener('click', () => {
      document.body.classList.toggle('sidebar-minimized');
      const icon = desktopToggleBtn.querySelector('i');
      if (icon) {
        icon.className = document.body.classList.contains('sidebar-minimized')
          ? 'bi bi-chevron-bar-right'
          : 'bi bi-chevron-bar-left';
      }
      setTimeout(updateCarouselArrowState, 320);
    });
  }

  const fullscreenBtn = $('btn-fullscreen');
  if (fullscreenBtn) {
    fullscreenBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });
    document.addEventListener('fullscreenchange', () => {
      const icon = fullscreenBtn.querySelector('i');
      if (icon) {
        icon.className = document.fullscreenElement ? 'bi bi-fullscreen-exit' : 'bi bi-arrows-fullscreen';
      }
    });
  }

  // 14. INITIALIZE STOREFRONT
  hydratePlatformIdentity();
  renderPackages();
  selectServiceByIndex(0);
  renderRecentReceipts();
});