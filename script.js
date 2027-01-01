// Ustaw bieżący rok w stopce
const yearSpan = document.getElementById('year');
if (yearSpan) {
  yearSpan.textContent = new Date().getFullYear();
}

// Łamanie tekstu: „i”, „w”, „z” itp. nie zostają na końcu wiersza, a myślnik go nie zaczyna
const glue = text => text
  .replace(/(^|[\s(„])([aiouwz])\s+/gi, '$1$2\u00a0')
  .replace(/(^|[\s(„])([aiouwz])\s+/gi, '$1$2\u00a0') // drugi raz dla zbitek typu „a w”
  .replace(/\s+([-–])\s+/g, '\u00a0$1 ')
  .replace(/(\d)\s+zł/g, '$1\u00a0zł');

const textNodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (textNodes.nextNode()) {
  const node = textNodes.currentNode;
  if (!node.parentElement.closest('script, textarea')) node.nodeValue = glue(node.nodeValue);
}

// Toggle menu mobilne
const navToggle = document.getElementById('navToggle');
const navList = document.getElementById('navList');

const setMenu = open => {
  if (!navToggle || !navList) return;
  navList.classList.toggle('nav-open', open);
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', open ? 'Zamknij menu' : 'Otwórz menu');
};

if (navToggle && navList) {
  navToggle.addEventListener('click', () => {
    setMenu(!navList.classList.contains('nav-open'));
  });

  // Zamknij menu po kliknięciu obok niego lub klawiszem Escape
  document.addEventListener('click', event => {
    if (!navToggle.contains(event.target) && !navList.contains(event.target)) setMenu(false);
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && navList.classList.contains('nav-open')) {
      setMenu(false);
      navToggle.focus();
    }
  });
}

// Przewijanie do sekcji: spokojniejsze niż domyślne w przeglądarce
const header = document.querySelector('.site-header');
const scrollLinks = document.querySelectorAll('[data-target]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const serviceSelect = document.getElementById('type');

let scrollFrame = 0;
const stopScrolling = () => cancelAnimationFrame(scrollFrame);

// Pozycja menu wybrana kliknięciem, dopóki trwa przewijanie (linia jedzie prosto do niej)
let pinnedKey = null;
const releasePin = () => { pinnedKey = null; };

// Każdy ruch użytkownika (kółko, dotyk, klawisz) przerywa animację
['wheel', 'touchstart', 'mousedown', 'keydown'].forEach(type => {
  window.addEventListener(type, () => {
    stopScrolling();
    releasePin();
  }, { passive: true });
});

const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2);

const scrollSlowly = top => {
  stopScrolling();
  const end = Math.max(0, Math.min(top, document.documentElement.scrollHeight - window.innerHeight));
  const start = window.scrollY;
  const distance = end - start;

  if (reducedMotion.matches || Math.abs(distance) < 2) {
    window.scrollTo(0, end);
    releasePin();
    return;
  }

  // Im dalej, tym trochę dłużej: od 0,8 do 1,5 s
  const duration = Math.min(1500, Math.max(800, 700 + Math.abs(distance) * 0.25));
  let startTime;

  const step = now => {
    if (startTime === undefined) startTime = now;
    const progress = Math.min(1, (now - startTime) / duration);
    window.scrollTo(0, start + distance * easeInOut(progress));
    if (progress < 1) scrollFrame = requestAnimationFrame(step);
    else releasePin();
  };

  scrollFrame = requestAnimationFrame(step);
};

// Wybór zakresu (pełne / jedna część) dotyczy tylko odwołań z polskiego i angielskiego
const scopeField = document.getElementById('scopeField');

const updateScope = () => {
  if (!scopeField || !serviceSelect) return;
  const show = /^odwolanie-(polski|angielski)-/.test(serviceSelect.value);
  scopeField.hidden = !show;
  scopeField.disabled = !show;
};

if (serviceSelect) {
  serviceSelect.addEventListener('change', updateScope);
  window.addEventListener('pageshow', updateScope);
}

// Przycisk z cennika wybiera od razu właściwą usługę w formularzu
const selectService = service => {
  if (!serviceSelect || !service) return;
  serviceSelect.value = service;
  updateScope();

  const field = serviceSelect.closest('.field');
  field.classList.remove('is-highlighted');
  void field.offsetWidth; // uruchamia animację od nowa przy kolejnym kliknięciu
  field.classList.add('is-highlighted');
};

scrollLinks.forEach(link => {
  link.addEventListener('click', function (e) {
    // Otwieranie w nowej karcie (Cmd/Ctrl + klik) działa normalnie
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;

    const targetId = this.dataset.target;
    const service = this.dataset.service;
    let target = targetId === 'top' ? document.body : document.getElementById(targetId);
    // Z cennika przewijamy prosto do formularza (na telefonie jest pod tekstem o kontakcie)
    if (service && serviceSelect) target = serviceSelect.form;
    // Jeśli tej sekcji nie ma na podstronie, link działa zwyczajnie
    if (!target) return;
    e.preventDefault();

    selectService(service);

    const headerOffset = (header ? header.offsetHeight : 0) + (service ? 16 : 0);
    const targetTop = targetId === 'top'
      ? 0
      : target.getBoundingClientRect().top + window.scrollY - headerOffset;

    const key = menuKey[targetId] || targetId;
    pinnedKey = navList && navList.querySelector(`a[data-target="${key}"]`) ? key : null;
    updateActiveLink();
    scrollSlowly(targetTop);

    // Zostawiamy parametry z reklam (np. gclid), usuwamy tylko #sekcję
    history.replaceState(null, '', window.location.pathname + window.location.search);
    setMenu(false);
  });
});

// Podświetlanie w menu sekcji, którą właśnie widać
const spySections = document.querySelectorAll('main section[id]');
const menuKey = { 'proces-odwolania': 'odwolania' };

// Linia pod bieżącą pozycją: sekcją na stronie głównej albo podstroną
const navLine = navList ? document.createElement('span') : null;

if (navLine) {
  navLine.className = 'nav-line';
  navLine.setAttribute('aria-hidden', 'true');
  navList.parentElement.classList.add('has-line');
  navList.parentElement.appendChild(navLine);
}

const moveLine = () => {
  if (!navLine) return;
  const link = navList.querySelector('a.is-active');
  if (!link) {
    navLine.style.opacity = '0';
    return;
  }
  const nav = navList.parentElement.getBoundingClientRect();
  const box = link.getBoundingClientRect();
  const inset = parseFloat(getComputedStyle(link).paddingLeft);
  // Pod przyciskiem „Kontakt” linia leży tuż pod nim
  const below = link.classList.contains('nav-cta') ? 5 : -2;
  navLine.style.width = `${box.width - 2 * inset}px`;
  navLine.style.transform = `translate(${box.left - nav.left + inset}px, ${box.bottom - nav.top + below}px)`;
  navLine.style.opacity = '1';
  // Pierwsze ustawienie bez przejazdu z rogu menu
  if (!navLine.classList.contains('is-ready')) {
    requestAnimationFrame(() => navLine.classList.add('is-ready'));
  }
};

const updateActiveLink = () => {
  const line = window.innerHeight * 0.4;
  let current = '';
  spySections.forEach(section => {
    if (section.getBoundingClientRect().top <= line) current = section.id;
  });
  // Na samym dole strony zawsze zaznaczony jest kontakt
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  if (atBottom && document.getElementById('kontakt')) {
    current = 'kontakt';
  }

  const key = pinnedKey || menuKey[current] || current;
  navList.querySelectorAll('a[data-target]').forEach(link => {
    const active = link.dataset.target === key;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  moveLine();
};

if (navList) {
  let waiting = false;
  window.addEventListener('scroll', () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      updateActiveLink();
      waiting = false;
    });
  }, { passive: true });
  updateActiveLink();
  window.addEventListener('resize', moveLine);
  // Po załadowaniu czcionki szerokości pozycji się zmieniają
  if (document.fonts) document.fonts.ready.then(moveLine);
}

// Łagodne pojawianie się elementów przy przewijaniu (każdy tylko raz)
if (!reducedMotion.matches && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.replace('reveal', 'reveal-in');
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -48px 0px' });

  document.querySelectorAll('[data-reveal]').forEach(element => {
    // Sąsiednie karty pojawiają się jedna po drugiej
    const siblings = [...element.parentElement.children].filter(el => el.hasAttribute('data-reveal'));
    element.style.setProperty('--delay', `${siblings.indexOf(element) * 90}ms`);
    element.classList.add('reveal');
    observer.observe(element);
  });

  // Po animacji element wraca do zwykłych stylów (działa unoszenie po najechaniu)
  document.addEventListener('animationend', event => {
    if (event.animationName === 'rise') event.target.classList.remove('reveal-in');
  });
}

// Pytania: odpowiedź rozsuwa się płynnie i tak samo się chowa
document.querySelectorAll('.faq details').forEach(details => {
  const summary = details.querySelector('summary');
  const answer = summary.nextElementSibling;
  const easing = 'cubic-bezier(0.2, 0.7, 0.2, 1)';
  let animations = [];

  summary.addEventListener('click', event => {
    // Gdy ktoś wyłączył ruch w systemie, zostaje zwykłe otwieranie
    if (reducedMotion.matches || !details.animate) return;
    event.preventDefault();

    const open = !details.open || details.classList.contains('is-closing');
    // Wysokość i przezroczystość mierzymy przed przerwaniem poprzedniej animacji (szybkie klikanie)
    const from = details.offsetHeight;
    const opacity = details.open ? Number(getComputedStyle(answer).opacity) : 0;
    animations.forEach(animation => animation.cancel());

    details.classList.toggle('is-closing', !open);
    details.style.overflow = 'hidden';
    if (open) details.open = true;

    const border = details.offsetHeight - details.clientHeight;
    const to = open ? details.offsetHeight : summary.offsetHeight + border;

    const resize = details.animate(
      { height: [`${from}px`, `${to}px`] },
      { duration: 320, easing, fill: 'forwards' }
    );
    const fade = answer.animate(
      {
        opacity: [opacity, open ? 1 : 0],
        transform: open ? ['translateY(-6px)', 'none'] : ['none', 'translateY(-6px)']
      },
      { duration: open ? 320 : 220, easing, fill: 'forwards' }
    );
    animations = [resize, fade];

    resize.onfinish = () => {
      if (!open) details.open = false;
      details.classList.remove('is-closing');
      details.style.overflow = '';
      animations.forEach(animation => animation.cancel());
      animations = [];
    };
  });
});

// Podstrona z terminami: zakładki maj / czerwiec / sierpień
const tabList = document.querySelector('.tabs');

if (tabList) {
  const tabButtons = [...tabList.querySelectorAll('[role="tab"]')];
  const panels = tabButtons.map(button => document.getElementById(button.getAttribute('aria-controls')));

  const selectTab = index => {
    tabButtons.forEach((button, i) => {
      button.setAttribute('aria-selected', String(i === index));
      button.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
  };

  tabButtons.forEach((button, index) => {
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].setAttribute('aria-labelledby', button.id);

    button.addEventListener('click', () => {
      selectTab(index);
      // Adres zapamiętuje zakładkę, więc można wysłać komuś link np. do poprawki
      history.replaceState(null, '', `${window.location.search}#${panels[index].id}`);
    });

    // Strzałkami przechodzi się między zakładkami
    button.addEventListener('keydown', event => {
      const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!move) return;
      event.preventDefault();
      const next = tabButtons[(index + move + tabButtons.length) % tabButtons.length];
      next.focus();
      next.click();
    });
  });

  tabList.hidden = false;
  tabList.parentElement.classList.add('is-tabbed');
  selectTab(Math.max(0, panels.findIndex(panel => `#${panel.id}` === window.location.hash)));
}

// Podstrona o wglądzie: po wybraniu województwa zostaje właściwa komisja
const regionSelect = document.getElementById('voivodeship');

if (regionSelect) {
  const grid = document.querySelector('.oke-grid');

  const filterBoards = () => {
    const region = regionSelect.value;
    grid.querySelectorAll('[data-regions]').forEach(card => {
      card.hidden = region !== '' && !card.dataset.regions.split(' ').includes(region);
    });
    grid.classList.toggle('is-filtered', region !== '');
  };

  regionSelect.addEventListener('change', filterBoards);
  window.addEventListener('pageshow', filterBoards);
  filterBoards();
}

// Kalkulator terminu: wniosek o weryfikację składa się w 2 dni robocze od wglądu
const viewDate = document.getElementById('viewDate');
const deadline = document.getElementById('deadline');

if (viewDate && deadline) {
  const dayKey = date => `${date.getMonth() + 1}-${date.getDate()}`;

  const addDays = (date, days) => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  };

  // Data Wielkanocy (algorytm Meeusa)
  const easter = year => {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day, 12);
  };

  // Soboty, niedziele i święta ustawowo wolne od pracy
  const isWorkday = date => {
    if (date.getDay() === 0 || date.getDay() === 6) return false;
    const holidays = ['1-1', '1-6', '5-1', '5-3', '8-15', '11-1', '11-11', '12-24', '12-25', '12-26'];
    const sunday = easter(date.getFullYear());
    holidays.push(dayKey(addDays(sunday, 1)), dayKey(addDays(sunday, 60))); // Poniedziałek Wielkanocny, Boże Ciało
    return !holidays.includes(dayKey(date));
  };

  const showDeadline = () => {
    const [year, month, day] = viewDate.value.split('-').map(Number);
    if (!year || year < 2025 || year > 2100) {
      deadline.textContent = 'Wybierz datę, a pokażemy ostatni dzień na wniosek.';
      return;
    }

    let last = new Date(year, month - 1, day, 12);
    for (let left = 2; left > 0;) {
      last = addDays(last, 1);
      if (isWorkday(last)) left -= 1;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const text = last.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const result = document.createElement('strong');
    result.textContent = text;
    deadline.replaceChildren(last < today ? 'Ten termin już minął. Ostatni dzień był:' : 'Wniosek złóż najpóźniej:', result);
  };

  viewDate.addEventListener('input', showDeadline);
  window.addEventListener('pageshow', showDeadline);
  showDeadline();
}

// Formularz: wysyłka do Formspree w tle i potwierdzenie na stronie
const contactForm = document.getElementById('contactForm');
const formStatus = document.getElementById('formStatus');

if (contactForm && formStatus) {
  const submitButton = contactForm.querySelector('button[type="submit"]');

  const setStatus = (text, type) => {
    formStatus.textContent = text;
    formStatus.className = type ? `form-status form-status--${type}` : 'form-status';
  };

  contactForm.addEventListener('submit', async event => {
    event.preventDefault();
    submitButton.disabled = true;
    setStatus('Wysyłanie wiadomości...');

    try {
      const response = await fetch(contactForm.action, {
        method: 'POST',
        body: new FormData(contactForm),
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) throw new Error(`Formspree: ${response.status}`);

      contactForm.reset();
      updateScope();
      if (window.kmTrackLead) window.kmTrackLead(); // konwersja Google Ads, tylko po zgodzie
      setStatus('Dziękujemy! Wiadomość została wysłana. Odpowiemy na podany adres e-mail.', 'success');
      submitButton.disabled = false;
    } catch (error) {
      if (navigator.onLine) {
        // Np. Formspree wymaga reCAPTCHA: wysyłamy klasycznie, przez ich stronę
        contactForm.submit();
      } else {
        setStatus('Brak połączenia z internetem. Spróbuj ponownie za chwilę.', 'error');
      }
      submitButton.disabled = false;
    }
  });
}
