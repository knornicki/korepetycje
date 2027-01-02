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

// Element z data-center (karta aplikacji) ląduje na środku ekranu; gdy się nie mieści, widać go od góry
const centeredTop = element => {
  let top = 0;
  // offsetTop pomija przesunięcia z animacji pojawiania się
  for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
  const headerHeight = header ? header.offsetHeight : 0;
  const spare = window.innerHeight - headerHeight - element.offsetHeight;
  return top - headerHeight - Math.max(16, spare / 2);
};

// Wejście z podstrony pod adres z #aplikacja: po wczytaniu też ustawiamy kartę na środku
const linked = document.getElementById(window.location.hash.slice(1));
const navigation = window.performance.getEntriesByType('navigation')[0];
// Przy odświeżeniu i „Wstecz” zostaje pozycja zapamiętana przez przeglądarkę
if (linked && linked.hasAttribute('data-center') && (!navigation || navigation.type === 'navigate')) {
  window.addEventListener('load', () => {
    setTimeout(() => window.scrollTo(0, centeredTop(linked)), 0);
  });
}

// Temat maila zależy od wybranej usługi, więc w poczcie można ustawić reguły przenoszące do folderów
const updateSubject = () => {
  const field = serviceSelect.form.querySelector('[name="_subject"]');
  const subject = serviceSelect.selectedOptions[0]?.dataset.subject;
  field.value = subject ? `${subject} – nowe zgłoszenie` : 'Nowa wiadomość z korepetycjematura.pl';
};

// Załączniki działają po wpisaniu adresu skryptu Google w data-endpoint formularza
const uploadField = document.getElementById('uploadField');
const fileInput = document.getElementById('files');
const fileList = document.getElementById('fileList');
const uploadNote = document.getElementById('uploadNote');
const uploadConsent = document.getElementById('uploadConsent');
const uploadPending = document.getElementById('uploadPending');
const uploadReminder = document.getElementById('uploadReminder');
const MAX_FILES = 30;
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
let attachments = [];

const typeOf = file => file.type || { heic: 'image/heic', heif: 'image/heif', pdf: 'application/pdf' }[file.name.split('.').pop().toLowerCase()] || '';
const formatSize = bytes => bytes < 1048576
  ? `${Math.max(1, Math.round(bytes / 1024))} KB`
  : `${(bytes / 1048576).toLocaleString('pl-PL', { maximumFractionDigits: 1 })} MB`;

const updateUpload = () => {
  if (!uploadField || !serviceSelect) return;
  // Tylko po wybraniu odwołania z listy
  uploadField.hidden = !serviceSelect.value.startsWith('odwolanie-');
  // Potwierdzenie o zamazanych danych jest wymagane tylko wtedy, gdy są pliki
  uploadConsent.hidden = attachments.length === 0;
  uploadConsent.querySelector('input').required = !uploadField.hidden && attachments.length > 0;
  // Bez adresu skryptu pliki nie są wysyłane: mówimy o tym klientowi i dopisujemy w mailu do Ciebie
  const unsent = !serviceSelect.form.dataset.endpoint && !uploadField.hidden && attachments.length > 0;
  uploadPending.hidden = !unsent;
  uploadField.querySelector('.upload-mail').hidden = unsent;
  uploadReminder.disabled = !unsent;
  uploadReminder.value = unsent
    ? `Klient dodał w formularzu pliki (${attachments.length}), ale nie zostały wysłane. Poproś o przesłanie ich mailem.`
    : '';
};

const thumbnailText = text => Object.assign(document.createElement('span'), { className: 'upload-thumb', textContent: text });

const renderFiles = note => {
  if (!fileList) return;
  fileList.replaceChildren(...attachments.map(item => {
    let thumb = thumbnailText('PDF');
    if (typeOf(item.file).startsWith('image/')) {
      thumb = Object.assign(document.createElement('img'), { className: 'upload-thumb', src: item.url, alt: '' });
      thumb.addEventListener('error', () => thumb.replaceWith(thumbnailText('FOTO'))); // np. HEIC
    }
    const name = Object.assign(document.createElement('span'), { className: 'upload-name', textContent: item.file.name });
    const size = Object.assign(document.createElement('span'), { className: 'upload-size', textContent: formatSize(item.file.size) });
    const remove = Object.assign(document.createElement('button'), { type: 'button', className: 'upload-remove', textContent: '×' });
    remove.setAttribute('aria-label', `Usuń plik ${item.file.name}`);
    remove.addEventListener('click', () => {
      URL.revokeObjectURL(item.url);
      attachments = attachments.filter(other => other !== item);
      renderFiles();
    });
    const row = document.createElement('li');
    row.append(thumb, name, size, remove);
    return row;
  }));
  uploadNote.textContent = note || '';
  updateUpload();
};

const addFiles = files => {
  let note = '';
  [...files].forEach(file => {
    if (!/^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/.test(typeOf(file))) note = 'Można dodać tylko zdjęcia i pliki PDF.';
    else if (attachments.length >= MAX_FILES) note = `Można dodać najwyżej ${MAX_FILES} plików.`;
    else attachments.push({ file, url: URL.createObjectURL(file) });
  });
  renderFiles(note);
};

if (fileInput) {
  fileInput.addEventListener('change', () => {
    addFiles(fileInput.files);
    fileInput.value = '';
  });

  const drop = fileInput.closest('.upload-drop');
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(type => drop.addEventListener(type, event => {
    event.preventDefault();
    drop.classList.toggle('is-over', type === 'dragenter' || type === 'dragover');
  }));
  drop.addEventListener('drop', event => addFiles(event.dataTransfer.files));
}

// Duże zdjęcia są przed wysłaniem zmniejszane, ale zostają na tyle ostre, żeby tekst był czytelny
const shrink = async file => {
  if (!typeOf(file).startsWith('image/') || file.size < 1.5 * 1048576) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 2600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch (error) {
    return file; // przeglądarka nie umie otworzyć tego formatu: wysyłamy oryginał
  }
};

const toBase64 = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

// Wybór zakresu (pełne / jedna część) dotyczy tylko odwołań z polskiego i angielskiego
const scopeField = document.getElementById('scopeField');

const updateScope = () => {
  if (!scopeField || !serviceSelect) return;
  updateSubject();
  updateUpload();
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
    let targetTop = target.getBoundingClientRect().top + window.scrollY - headerOffset;
    if (targetId === 'top') targetTop = 0;
    else if (target.hasAttribute('data-center')) targetTop = centeredTop(target);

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

// Formularz: wysyłka w tle (Formspree albo skrypt Google) i potwierdzenie na stronie
const contactForm = document.getElementById('contactForm');
const formStatus = document.getElementById('formStatus');

if (contactForm && formStatus) {
  const submitButton = contactForm.querySelector('button[type="submit"]');

  const setStatus = (text, type) => {
    formStatus.textContent = text;
    formStatus.className = type ? `form-status form-status--${type}` : 'form-status';
  };

  const sendError = message => Object.assign(new Error(message), { userMessage: message });

  // Skrypt Google dostaje dane i pliki w jednym zapytaniu
  const sendToScript = async endpoint => {
    const data = Object.fromEntries(new FormData(contactForm));
    const files = uploadField && !uploadField.hidden ? attachments.map(item => item.file) : [];
    if (files.length) setStatus('Wysyłanie plików, to może potrwać chwilę...');

    data.files = [];
    let total = 0;
    for (const original of files) {
      const file = await shrink(original);
      total += file.size;
      if (total > MAX_UPLOAD_BYTES) throw sendError('Pliki są za duże (limit 25 MB). Usuń część z nich albo wyślij je na nasz e-mail.');
      data.files.push({ name: file.name, type: typeOf(file), data: await toBase64(file) });
    }

    // text/plain nie wywołuje dodatkowego zapytania CORS, którego skrypt Google nie obsługuje
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (!result.ok) throw sendError(result.error);
  };

  contactForm.addEventListener('submit', async event => {
    event.preventDefault();
    const endpoint = contactForm.dataset.endpoint;
    const unsentFiles = Boolean(uploadReminder && !uploadReminder.disabled);
    submitButton.disabled = true;
    setStatus('Wysyłanie wiadomości...');

    try {
      if (endpoint) {
        await sendToScript(endpoint);
      } else {
        const response = await fetch(contactForm.action, {
          method: 'POST',
          body: new FormData(contactForm),
          headers: { Accept: 'application/json' }
        });
        if (!response.ok) throw new Error(`Formspree: ${response.status}`);
      }

      contactForm.reset();
      attachments.forEach(item => URL.revokeObjectURL(item.url));
      attachments = [];
      renderFiles();
      updateScope();
      if (window.kmTrackLead) window.kmTrackLead(); // konwersja Google Ads, tylko po zgodzie
      if (unsentFiles) {
        setStatus('Wiadomość wysłana. Zdjęcia wyślij jeszcze na kontakt@korepetycjematura.pl, bo z formularza na razie nie docierają.', 'warning');
      } else {
        setStatus('Dziękujemy! Wiadomość została wysłana. Odpowiemy na podany adres e-mail.', 'success');
      }
      submitButton.disabled = false;
    } catch (error) {
      if (!navigator.onLine) {
        setStatus('Brak połączenia z internetem. Spróbuj ponownie za chwilę.', 'error');
      } else if (endpoint) {
        setStatus(error.userMessage || 'Nie udało się wysłać. Spróbuj ponownie albo napisz na kontakt@korepetycjematura.pl.', 'error');
      } else {
        // Np. Formspree wymaga reCAPTCHA: wysyłamy klasycznie, przez ich stronę
        contactForm.submit();
      }
      submitButton.disabled = false;
    }
  });
}

// Pasek „Zadzwoń / Napisz” na telefonie: pojawia się po lekkim przewinięciu (żeby nie zasłaniać
// przycisków na pierwszym ekranie) i chowa się, gdy kontakt lub stopka są już na ekranie
const contactBar = document.querySelector('.contact-bar');

if (contactBar && 'IntersectionObserver' in window) {
  const onScreen = new Set();
  const update = () => contactBar.classList.toggle('is-visible', window.scrollY > 200 && onScreen.size === 0);
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) onScreen.add(entry.target);
      else onScreen.delete(entry.target);
    });
    update();
  });
  window.addEventListener('scroll', update, { passive: true });

  [document.getElementById('kontakt'), document.querySelector('.site-footer')]
    .filter(Boolean)
    .forEach(section => observer.observe(section));
}

// Podgląd aplikacji: kursor sam „klika” po kolejnych widokach; zakładki można też kliknąć samemu
const demo = document.querySelector('.app-demo');

if (demo) {
  const tabRow = demo.querySelector('.demo-tabs');
  const tabs = [...demo.querySelectorAll('[data-demo-tab]')];
  const scenes = [...demo.querySelectorAll('[data-demo-scene]')];
  const order = tabs.map(tab => tab.dataset.demoTab);
  const cursor = demo.querySelector('.demo-cursor');
  const track = demo.querySelector('.preview-track i');
  const animate = !reducedMotion.matches && 'IntersectionObserver' in window;
  const cancelled = Symbol('cancelled');
  let run = 0; // nowy numer przerywa poprzednią sekwencję
  let current = order[0];
  let visible = false;
  let started = false;

  const scene = name => scenes.find(item => item.dataset.demoScene === name);
  const wait = (ms, id) => new Promise((resolve, reject) => {
    setTimeout(() => (id === run ? resolve() : reject(cancelled)), ms);
  });

  // Kolorowa pastylka pod zakładkami, która płynnie przesuwa się na aktywną
  const pill = document.createElement('span');
  pill.className = 'demo-pill';
  pill.setAttribute('aria-hidden', 'true');
  tabRow.prepend(pill);
  demo.classList.add('has-pill');

  const movePill = () => {
    const tab = tabs.find(item => item.dataset.demoTab === current);
    pill.dataset.tab = current;
    pill.style.width = `${tab.offsetWidth}px`;
    pill.style.height = `${tab.offsetHeight}px`;
    pill.style.transform = `translate(${tab.offsetLeft}px, ${tab.offsetTop}px)`;
  };
  // Po zmianie rozmiaru (obrót telefonu, doczytana czcionka) ustawiamy ją bez animacji
  const snapPill = () => {
    pill.classList.add('is-instant');
    movePill();
    void pill.offsetWidth;
    pill.classList.remove('is-instant');
  };
  snapPill();
  if ('ResizeObserver' in window) {
    let sizes = '';
    const resize = new ResizeObserver(() => {
      const now = tabs.map(tab => `${tab.offsetWidth}x${tab.offsetHeight}`).join();
      if (sizes && now !== sizes) snapPill();
      sizes = now;
    });
    tabs.forEach(tab => resize.observe(tab));
  }

  const show = name => {
    current = name;
    tabs.forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.demoTab === name)));
    scenes.forEach(item => item.classList.toggle('is-active', item === scene(name)));
    movePill();
  };
  const reset = name => scene(name).querySelectorAll('.is-on').forEach(item => item.classList.remove('is-on'));
  const finish = name => {
    scene(name).querySelectorAll('[data-final]').forEach(item => item.classList.add('is-on'));
    track.style.transform = `scaleX(${scene(name).dataset.progress})`;
  };

  // Kursor dojeżdża, naciska, a skutek widać od razu po puszczeniu
  const click = async (element, id, effect) => {
    const box = demo.getBoundingClientRect();
    const target = element.getBoundingClientRect();
    // Czubek strzałki leży w punkcie (5, 3) obrazka
    const x = target.left - box.left + Math.min(target.width * 0.65, target.width - 8) - 5;
    const y = target.top - box.top + target.height * 0.55 - 3;
    cursor.style.transform = `translate(${x}px, ${y}px)`;
    await wait(700, id);
    cursor.classList.add('is-click');
    element.classList.add('is-pressed');
    await wait(130, id);
    element.classList.remove('is-pressed');
    effect();
    await wait(330, id);
    cursor.classList.remove('is-click');
  };

  const actions = {
    asystent: async (root, id) => {
      const chip = root.querySelector('.demo-chip');
      await click(chip, id, () => {
        chip.classList.add('is-on');
        root.querySelector('.demo-question').classList.add('is-on');
      });
      const typing = root.querySelector('.demo-typing');
      typing.classList.add('is-on');
      await wait(1100, id);
      typing.classList.remove('is-on');
    },
    lektury: async (root, id) => {
      // Otwiera streszczenie, a potem oznacza lekturę jako przeczytaną
      const summary = root.querySelector('.demo-action-summary');
      const sheet = root.querySelector('.demo-sheet');
      await click(summary, id, () => {
        summary.classList.add('is-on');
        sheet.classList.add('is-on');
      });
      await wait(1300, id);
      sheet.classList.remove('is-on');
      summary.classList.remove('is-on');
      await wait(250, id);
      await click(root.querySelector('.demo-read'), id, () => finish('lektury'));
    },
    ustna: (root, id) => click(root.querySelector('.demo-button'), id, () => finish('ustna')),
    arkusze: (root, id) => click(root.querySelector('.demo-option[data-final]'), id, () => finish('arkusze'))
  };

  const stop = () => {
    run += 1;
    demo.classList.remove('is-playing');
    cursor.classList.remove('is-click');
    demo.querySelectorAll('.is-pressed').forEach(item => item.classList.remove('is-pressed'));
  };

  const play = async (name, { chosen = false, resume = false } = {}) => {
    stop();
    const id = run;
    demo.classList.add('is-playing');
    try {
      let index = order.indexOf(name);
      if (resume) {
        // Po powrocie na ekran: chwila na gotowy widok i dalej do następnej zakładki
        await wait(900, id);
        index = (index + 1) % order.length;
      }
      for (let first = !resume; ; first = false, index = (index + 1) % order.length) {
        const next = order[index];
        const enter = () => {
          reset(next);
          show(next);
        };
        if (first) enter();
        else await click(tabs[index], id, enter);
        await wait(600, id);
        await actions[next](scene(next), id);
        finish(next);
        // Po własnym kliknięciu widok zostaje dłużej
        await wait(first && chosen ? 6000 : 2200, id);
      }
    } catch (error) {
      if (error !== cancelled) throw error;
    }
  };

  tabs.forEach(tab => tab.addEventListener('click', () => {
    const name = tab.dataset.demoTab;
    if (animate) {
      started = true;
      play(name, { chosen: true });
    } else {
      show(name);
      finish(name);
    }
  }));

  // Pokaz działa tylko wtedy, gdy podgląd widać na ekranie
  if (animate) {
    reset(current); // pusty widok, zanim podgląd wjedzie na ekran, żeby nic nie mignęło
    cursor.style.transform = `translate(${demo.clientWidth - 48}px, ${demo.clientHeight - 36}px)`;
    new IntersectionObserver(([entry]) => {
      const onScreen = entry.intersectionRatio >= 0.4;
      if (onScreen === visible) return;
      visible = onScreen;
      if (onScreen) {
        if (!demo.classList.contains('is-playing')) play(current, { resume: started });
        started = true;
      } else {
        stop();
        reset(current);
        finish(current); // poza ekranem zostaje gotowy widok
      }
    }, { threshold: [0, 0.4] }).observe(demo);
  }
}
