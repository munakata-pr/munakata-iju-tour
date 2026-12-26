// 宗像市暮らし体感バスツアー 特設サイト スクリプト（v2.1.0）
// 第2回（2027年1月16日開催）申込フォーム送信・A11yアコーディオン・モバイルメニュー・スクロール連動演出・ScrollSpy
const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbwRqmI1_GBfy4Nw-hOaZhFP9BHZOw3O5ALvrXNwZNk2BqwZYKZFOPaYYh1qBoAMTgI4/exec';

document.addEventListener('DOMContentLoaded', () => {

  // 1. Header Scroll Effect, Reading Progress Bar & Active Nav (ScrollSpy)
  const header = document.querySelector('.header');
  const progressBar = document.querySelector('.scroll-progress');
  const hashNavLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
  const spyTargets = hashNavLinks
    .map((link) => {
      const id = link.getAttribute('href').slice(1);
      const section = id ? document.getElementById(id) : null;
      return section ? { link, section } : null;
    })
    .filter(Boolean);

  const updateScrollUI = () => {
    try {
      const y = window.scrollY;
      if (header) {
        header.classList.toggle('scrolled', y > 32);
      }
      if (progressBar) {
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        const pct = scrollable > 0 ? Math.min(100, Math.max(0, (y / scrollable) * 100)) : 0;
        progressBar.style.width = pct.toFixed(1) + '%';
      }
      if (spyTargets.length > 0) {
        const offset = (header ? header.offsetHeight : 72) + 80;
        let current = null;
        for (const item of spyTargets) {
          if (item.section.getBoundingClientRect().top <= offset) {
            current = item;
          }
        }
        spyTargets.forEach((item) => {
          const active = item === current;
          item.link.classList.toggle('is-current', active);
          if (active) item.link.setAttribute('aria-current', 'location');
          else item.link.removeAttribute('aria-current');
        });
      }
    } catch (e) { /* 補助UIエラーで本体処理を止めない */ }
  };
  window.addEventListener('scroll', updateScrollUI, { passive: true });
  updateScrollUI();

  // 2. Progressive-Enhancement Scroll Reveal (Never leaves content hidden)
  try {
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const revealEls = Array.from(document.querySelectorAll('.reveal'));
    if (!prefersReduced && 'IntersectionObserver' in window && revealEls.length > 0) {
      const vh = window.innerHeight || 800;
      revealEls.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.96) {
          el.classList.add('is-visible');
        }
      });
      document.documentElement.classList.add('js-reveal');

      const revealPassed = () => {
        const limit = (window.innerHeight || 800) + 180;
        revealEls.forEach((el) => {
          if (!el.classList.contains('is-visible') && el.getBoundingClientRect().top < limit) {
            el.classList.add('is-visible');
            io.unobserve(el);
          }
        });
      };

      const io = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight + 140) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px 140px 0px', threshold: 0 });

      revealEls.forEach((el) => {
        if (!el.classList.contains('is-visible')) io.observe(el);
      });

      window.addEventListener('scroll', revealPassed, { passive: true });
      window.addEventListener('hashchange', () => setTimeout(revealPassed, 100));
      document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', () => setTimeout(revealPassed, 150));
      });
      setTimeout(revealPassed, 600);
    }
  } catch (e) {
    document.documentElement.classList.remove('js-reveal');
  }

  // 3. Mobile Menu Toggle (Accessible <button> + Escape key)
  const menuToggle = document.getElementById('menuToggle');
  const nav = document.getElementById('nav');
  const navCloseTriggers = document.querySelectorAll('.nav-link, .nav-mobile-cta a');

  const setMenuOpen = (open) => {
    if (!menuToggle || !nav) return;
    nav.classList.toggle('active', open);
    menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuToggle.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    document.body.style.overflow = open ? 'hidden' : '';
  };

  if (menuToggle && nav) {
    menuToggle.addEventListener('click', () => {
      setMenuOpen(!nav.classList.contains('active'));
    });

    navCloseTriggers.forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('active')) {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
  }

  // 4. Accessible Accordions (FAQ & Terms/Privacy) + Hash Auto-Open
  const accordionButtons = document.querySelectorAll('.accordion-header');
  const setAccordionOpen = (item, open) => {
    if (!item) return;
    item.classList.toggle('active', open);
    const btn = item.querySelector('.accordion-header');
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  accordionButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.accordion-item');
      if (!item) return;
      const group = item.closest('.accordion-list');
      const willOpen = !item.classList.contains('active');
      if (group && group.dataset.singleOpen === 'true') {
        group.querySelectorAll('.accordion-item').forEach((other) => {
          if (other !== item) setAccordionOpen(other, false);
        });
      }
      setAccordionOpen(item, willOpen);
    });
  });

  // フッターの「個人情報保護方針」(#privacy) 等で遷移時に該当アコーディオンを自動展開
  const openAccordionByHash = (hash) => {
    if (!hash || hash.length <= 1) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    const item = target.classList.contains('accordion-item') ? target : target.closest('.accordion-item');
    if (item) {
      setAccordionOpen(item, true);
      setTimeout(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };
  if (window.location.hash) {
    openAccordionByHash(window.location.hash);
  }
  window.addEventListener('hashchange', () => openAccordionByHash(window.location.hash));
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      const href = link.getAttribute('href');
      if (href) openAccordionByHash(href);
    });
  });

  // 5. Booking Form (/tour2/)
  const form = document.getElementById('bookingForm');
  const modal = document.getElementById('successModal');
  const modalClose = document.getElementById('modalCloseBtn');
  const participantsSelect = document.getElementById('participants');

  // 2人目はGAS側に専用列（J〜L列）があるため既存のid（companion_*）を維持
  const COMPANION_IDS = {
    2: { name: 'companion_name', age: 'companion_age', rel: 'companion_relationship' },
    3: { name: 'companion3_name', age: 'companion3_age', rel: 'companion3_relationship' },
    4: { name: 'companion4_name', age: 'companion4_age', rel: 'companion4_relationship' },
    5: { name: 'companion5_name', age: 'companion5_age', rel: 'companion5_relationship' }
  };

  function participantsCount() {
    return participantsSelect ? parseInt(participantsSelect.value, 10) || 1 : 1;
  }

  // 電話番号の表記ゆれを吸収（全角数字→半角、ハイフン・スペース・括弧を除去）
  const PHONE_PATTERN = /^[0-9]{10,13}$/;
  const EMAIL_PATTERN = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  function normalizePhone(value) {
    return value
      .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
      .replace(/[\s　\-‐‑‒–—―−－ーｰ()（）]/g, '');
  }

  function errorContainer(inputElement) {
    if (inputElement.type === 'checkbox') {
      return inputElement.closest('.checkbox-item') || inputElement.closest('.form-group');
    }
    return inputElement.parentElement;
  }

  function showError(inputElement, message) {
    const container = errorContainer(inputElement);
    if (!container) return;
    container.classList.add('has-error');
    inputElement.setAttribute('aria-invalid', 'true');
    let errorMsg = container.querySelector('.form-error-msg');
    if (!errorMsg) {
      errorMsg = document.createElement('div');
      errorMsg.className = 'form-error-msg';
      errorMsg.setAttribute('role', 'alert');
      if (inputElement.type === 'checkbox') {
        container.appendChild(errorMsg);
      } else {
        inputElement.insertAdjacentElement('afterend', errorMsg);
      }
    }
    errorMsg.textContent = message;
  }

  function clearError(inputElement) {
    if (!inputElement) return;
    const container = errorContainer(inputElement);
    if (container) container.classList.remove('has-error');
    inputElement.removeAttribute('aria-invalid');
  }

  function showFormSummaryError(message) {
    const errorSummary = document.getElementById('formErrorSummary');
    if (!errorSummary) return;
    errorSummary.textContent = message;
    errorSummary.classList.add('active');
    errorSummary.scrollIntoView({ behavior: 'smooth', block: 'center' });
    try { errorSummary.focus({ preventScroll: true }); } catch (e) {}
  }

  // 同行者ブロック（2〜5人目）の表示制御
  function updateCompanionBlocks() {
    const n = participantsCount();
    [2, 3, 4, 5].forEach((i) => {
      const block = document.getElementById('companion_block_' + i);
      if (!block) return;
      const show = n >= i;
      block.style.display = show ? 'block' : 'none';
      if (!show) {
        const ids = COMPANION_IDS[i];
        [ids.name, ids.age, ids.rel].forEach((id) => {
          const el = document.getElementById(id);
          if (el) {
            el.value = '';
            clearError(el);
          }
        });
      }
    });
  }

  if (participantsSelect) {
    participantsSelect.addEventListener('change', updateCompanionBlocks);
  }

  if (form) {
    // 送信処理
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let isValid = true;
      let firstInvalidInput = null;
      const markInvalid = (el, msg) => {
        showError(el, msg);
        if (!firstInvalidInput) firstInvalidInput = el;
        isValid = false;
      };

      const courseSelect = document.getElementById('tour_course');
      if (courseSelect && courseSelect.value === '') {
        markInvalid(courseSelect, '参加希望ツアーを選択してください。');
      } else {
        clearError(courseSelect);
      }

      const nameInput = document.getElementById('name');
      if (nameInput.value.trim() === '') {
        markInvalid(nameInput, 'お名前を入力してください。');
      } else {
        clearError(nameInput);
      }

      const ageInput = document.getElementById('age');
      if (ageInput.value.trim() === '') {
        markInvalid(ageInput, '年齢を入力してください。');
      } else if (isNaN(ageInput.value) || parseInt(ageInput.value, 10) <= 0) {
        markInvalid(ageInput, '正しい年齢を入力してください。');
      } else {
        clearError(ageInput);
      }

      const emailInput = document.getElementById('email');
      if (emailInput.value.trim() === '') {
        markInvalid(emailInput, 'メールアドレスを入力してください。');
      } else if (!EMAIL_PATTERN.test(emailInput.value.trim())) {
        markInvalid(emailInput, '有効なメールアドレス形式で入力してください。');
      } else {
        clearError(emailInput);
      }

      const phoneInput = document.getElementById('phone');
      phoneInput.value = normalizePhone(phoneInput.value);
      if (phoneInput.value === '') {
        markInvalid(phoneInput, '電話番号を入力してください。');
      } else if (!PHONE_PATTERN.test(phoneInput.value)) {
        markInvalid(phoneInput, '有効な電話番号を入力してください。');
      } else {
        clearError(phoneInput);
      }

      const addressInput = document.getElementById('address');
      if (addressInput.value.trim() === '') {
        markInvalid(addressInput, 'ご住所を入力してください。');
      } else {
        clearError(addressInput);
      }

      const placeStatusSelect = document.getElementById('place_status');
      if (placeStatusSelect && placeStatusSelect.value === '') {
        markInvalid(placeStatusSelect, '今後のお住まいの検討状況を選択してください。');
      } else {
        clearError(placeStatusSelect);
      }

      const accessSelect = document.getElementById('access_method');
      if (accessSelect && accessSelect.value === '') {
        markInvalid(accessSelect, 'JR東郷駅までお越しになる手段を選択してください。');
      } else {
        clearError(accessSelect);
      }

      // 同行者（表示中のブロックのみ）
      const nParticipants = participantsCount();
      for (let i = 2; i <= 5; i++) {
        if (nParticipants < i) continue;
        const ids = COMPANION_IDS[i];
        const nameEl = document.getElementById(ids.name);
        const ageEl = document.getElementById(ids.age);
        const relEl = document.getElementById(ids.rel);

        if (nameEl) {
          if (nameEl.value.trim() === '') {
            markInvalid(nameEl, '同行者様のお名前を入力してください。');
          } else {
            clearError(nameEl);
          }
        }
        if (ageEl) {
          if (ageEl.value.trim() === '') {
            markInvalid(ageEl, '同行者様の年齢を入力してください。');
          } else if (isNaN(ageEl.value) || parseInt(ageEl.value, 10) < 0) {
            markInvalid(ageEl, '正しい年齢を入力してください。');
          } else {
            clearError(ageEl);
          }
        }
        if (relEl) {
          if (relEl.value === '') {
            markInvalid(relEl, '代表者様との関係を選択してください。');
          } else {
            clearError(relEl);
          }
        }
      }

      // 規約と個人情報保護方針への一括同意（市の11/24依頼：規約8を単独欄にせず一括同意）
      const privacyAgree = document.getElementById('privacy_agree');
      if (!privacyAgree.checked) {
        markInvalid(privacyAgree, '規約と個人情報保護方針への同意が必要です。');
      } else {
        clearError(privacyAgree);
      }

      const partnerAgreed = privacyAgree.checked && privacyAgree.hasAttribute('data-includes-partner');
      const errorSummary = document.getElementById('formErrorSummary');

      if (!isValid) {
        if (errorSummary) {
          const errorCount = form.querySelectorAll('.has-error').length;
          errorSummary.textContent = '入力内容に ' + errorCount + ' 件の未入力・誤りがあります。赤く表示された項目をご確認ください。';
          errorSummary.classList.add('active');
        }
        if (firstInvalidInput) {
          const container = errorContainer(firstInvalidInput) || firstInvalidInput;
          container.scrollIntoView({ behavior: 'smooth', block: 'center' });
          try { firstInvalidInput.focus({ preventScroll: true }); } catch (err) {}
        }
        return;
      }

      if (errorSummary) {
        errorSummary.classList.remove('active');
      }

      const submitButton = form.querySelector('.btn-submit');
      const originalButtonText = submitButton.textContent;
      submitButton.disabled = true;
      submitButton.textContent = '送信中...';
      form.setAttribute('aria-busy', 'true');

      // 3人目以降の同行者
      const extraCompanions = [];
      for (let i = 3; i <= nParticipants; i++) {
        const ids = COMPANION_IDS[i];
        const nameEl = document.getElementById(ids.name);
        const ageEl = document.getElementById(ids.age);
        const relEl = document.getElementById(ids.rel);
        if (nameEl && nameEl.value.trim() !== '') {
          const relText = (relEl && relEl.selectedIndex >= 0) ? relEl.options[relEl.selectedIndex].text : '';
          extraCompanions.push(i + '人目：' + nameEl.value.trim() + '（' + (ageEl ? ageEl.value : '') + '歳・' + relText + '）');
        }
      }

      // GAS(doPost) 互換の24送信キーを維持
      const formData = {
        name: nameInput.value.trim(),
        age: ageInput.value.trim(),
        email: emailInput.value.trim(),
        phone: phoneInput.value.trim(),
        address: addressInput.value.trim(),
        participants: participantsSelect ? participantsSelect.value : '1',
        course: courseSelect.options[courseSelect.selectedIndex].text,
        course_wish_1: '',
        course_wish_2: '',
        course_wish_3: '',
        children: '',
        companions_extra: extraCompanions.join('／'),
        car_count: '',
        bento_count: '',
        residence_city: '',
        place_status: placeStatusSelect ? placeStatusSelect.value : '',
        partner_agree: partnerAgreed ? '同意する' : '',
        considering_area: document.getElementById('considering_area') ? document.getElementById('considering_area').value.trim() : '',
        move_timing: document.getElementById('move_timing') ? document.getElementById('move_timing').value : '',
        access_method: accessSelect ? accessSelect.value : '',
        allergy: '',
        lunch_note: document.getElementById('lunch_note') ? document.getElementById('lunch_note').value.trim() : '',
        how_found: Array.from(document.querySelectorAll('input[name="how_found"]:checked')).map((el) => el.value).join('／'),
        inquiry: document.getElementById('inquiry') ? document.getElementById('inquiry').value.trim() : ''
      };

      if (nParticipants >= 2) {
        const nameEl = document.getElementById(COMPANION_IDS[2].name);
        const ageEl = document.getElementById(COMPANION_IDS[2].age);
        const relEl = document.getElementById(COMPANION_IDS[2].rel);
        if (nameEl && ageEl && relEl) {
          formData.companionName = nameEl.value.trim();
          formData.companionAge = ageEl.value.trim();
          formData.companionRelationship = relEl.selectedIndex >= 0 ? relEl.options[relEl.selectedIndex].text : '';
        }
      }

      const postData = new URLSearchParams();
      Object.keys(formData).forEach((key) => postData.append(key, formData[key]));

      fetch(GAS_WEB_APP_URL, {
        method: 'POST',
        body: postData,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      })
        .then((response) => {
          if (!response.ok) throw new Error('Network response was not ok');
          return response.json();
        })
        .then((result) => {
          if (result.result === 'success') {
            if (typeof gtag === 'function') {
              gtag('event', 'generate_lead', {
                event_category: 'booking_form',
                event_label: 'tour_application'
              });
            }
            if (modal) {
              modal.classList.add('active');
              if (modalClose) modalClose.focus();
            }
            form.reset();
            updateCompanionBlocks();
          } else {
            console.error('GAS Error:', result.error);
            showFormSummaryError('お申し込みの送信に失敗しました。少し時間をおいてから再度お試しいただくか、下部のお問い合わせ窓口（050-3552-4484 / info@munakata.keizai.biz）までご連絡ください。');
          }
        })
        .catch((error) => {
          console.error('Submission error:', error);
          showFormSummaryError('通信エラーが発生しました。インターネットの接続状況をご確認のうえ再度お試しください。');
        })
        .finally(() => {
          submitButton.disabled = false;
          submitButton.textContent = originalButtonText;
          form.removeAttribute('aria-busy');
        });
    });

    // リアルタイムバリデーション
    const blockVisible = (blockId) => {
      const block = document.getElementById(blockId);
      return block && block.style.display !== 'none';
    };

    const validators = {
      name: (el) => el.value.trim() === '' ? 'お名前を入力してください。' : null,
      age: (el) => {
        if (el.value.trim() === '') return '年齢を入力してください。';
        if (isNaN(el.value) || parseInt(el.value, 10) <= 0) return '正しい年齢を入力してください。';
        return null;
      },
      email: (el) => {
        if (el.value.trim() === '') return 'メールアドレスを入力してください。';
        if (!EMAIL_PATTERN.test(el.value.trim())) return '有効なメールアドレス形式で入力してください。';
        return null;
      },
      phone: (el) => {
        const v = normalizePhone(el.value);
        if (v === '') return '電話番号を入力してください。';
        if (!PHONE_PATTERN.test(v)) return '有効な電話番号を入力してください。';
        return null;
      },
      address: (el) => el.value.trim() === '' ? 'ご住所を入力してください。' : null
    };

    [2, 3, 4, 5].forEach((i) => {
      const ids = COMPANION_IDS[i];
      validators[ids.name] = (el) => {
        if (!blockVisible('companion_block_' + i)) return null;
        return el.value.trim() === '' ? '同行者様のお名前を入力してください。' : null;
      };
      validators[ids.age] = (el) => {
        if (!blockVisible('companion_block_' + i)) return null;
        if (el.value.trim() === '') return '同行者様の年齢を入力してください。';
        if (isNaN(el.value) || parseInt(el.value, 10) < 0) return '正しい年齢を入力してください。';
        return null;
      };
    });

    const phoneEl = document.getElementById('phone');
    if (phoneEl) {
      phoneEl.addEventListener('blur', () => {
        phoneEl.value = normalizePhone(phoneEl.value);
      });
    }

    Object.keys(validators).forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('blur', () => {
        const msg = validators[id](el);
        if (msg) showError(el, msg);
        else clearError(el);
      });
      el.addEventListener('input', () => {
        if (validators[id](el) === null) clearError(el);
      });
    });

    ['tour_course', 'access_method', 'place_status', 'companion_relationship', 'companion3_relationship', 'companion4_relationship', 'companion5_relationship'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', () => {
        if (el.value !== '') clearError(el);
      });
    });

    const privacyEl = document.getElementById('privacy_agree');
    if (privacyEl) {
      privacyEl.addEventListener('change', () => {
        if (privacyEl.checked) clearError(privacyEl);
      });
    }
  }

  // Modal Close (Click, Backdrop, Escape)
  if (modalClose && modal) {
    const closeModal = () => modal.classList.remove('active');
    modalClose.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('active')) closeModal();
    });
  }
});
