// Zgoda na pliki cookies i pomiar reklam Google Ads
(() => {
  // Aby włączyć pomiar reklam, wklej identyfikator tagu z panelu Google Ads.
  // Bez niego żaden kod Google Ads się nie ładuje.
  const GOOGLE_ADS_ID = '';         // np. 'AW-123456789'
  const GOOGLE_ADS_CONVERSION = ''; // np. 'AW-123456789/AbCdEfGh' – wysłanie formularza (nieobowiązkowe)

  const STORAGE_KEY = 'km-consent';
  const YEAR = 365 * 24 * 60 * 60 * 1000;
  const policyUrl = new URL('polityka-prywatnosci.html#cookies', document.currentScript.src).href;

  const readChoice = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return saved && Date.now() - saved.time < YEAR ? saved : null;
    } catch (error) {
      return null;
    }
  };

  const saveChoice = marketing => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ marketing, time: Date.now() }));
    } catch (error) {
      // Przeglądarka blokuje zapis: baner pojawi się ponownie przy kolejnej wizycie
    }
  };

  // ---------- Google Ads (Consent Mode v2) ----------

  let tagLoaded = false;

  // gtag.js oczekuje obiektu arguments, dlatego zwykła funkcja
  function gtag() {
    window.dataLayer.push(arguments);
  }

  const consentState = value => ({
    ad_storage: value,
    ad_user_data: value,
    ad_personalization: value,
    analytics_storage: 'denied'
  });

  const enableAds = () => {
    if (!GOOGLE_ADS_ID) return;
    window.dataLayer = window.dataLayer || [];
    if (tagLoaded) {
      gtag('consent', 'update', consentState('granted'));
      return;
    }

    gtag('consent', 'default', consentState('denied'));
    gtag('consent', 'update', consentState('granted'));
    gtag('js', new Date());
    gtag('config', GOOGLE_ADS_ID);

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GOOGLE_ADS_ID)}`;
    document.head.append(script);
    tagLoaded = true;
  };

  const disableAds = () => {
    if (tagLoaded) gtag('consent', 'update', consentState('denied'));

    // Usuwa pliki Google Ads zapisane po wcześniejszej zgodzie
    const domain = window.location.hostname.replace(/^www\./, '');
    document.cookie.split(';')
      .map(cookie => cookie.split('=')[0].trim())
      .filter(name => name.startsWith('_gcl'))
      .forEach(name => {
        document.cookie = `${name}=; Max-Age=0; path=/`;
        document.cookie = `${name}=; Max-Age=0; path=/; domain=.${domain}`;
      });
  };

  // Wywoływane przez script.js po udanym wysłaniu formularza
  window.kmTrackLead = () => {
    const choice = readChoice();
    if (tagLoaded && GOOGLE_ADS_CONVERSION && choice && choice.marketing) {
      gtag('event', 'conversion', { send_to: GOOGLE_ADS_CONVERSION });
    }
  };

  // ---------- Baner ----------

  const banner = document.createElement('section');
  banner.className = 'cookie';
  banner.hidden = true;
  banner.setAttribute('role', 'dialog');
  banner.setAttribute('aria-labelledby', 'cookieTitle');
  banner.innerHTML = `
    <h2 id="cookieTitle" tabindex="-1">Twoja prywatność</h2>
    <p>
      Za Twoją zgodą użyjemy plików Google Ads, żeby mierzyć skuteczność reklam. Twój wybór zapamiętamy
      w przeglądarce. <a href="${policyUrl}">Polityka prywatności</a>
    </p>
    <div class="cookie-settings" id="cookieSettings" hidden>
      <div class="cookie-row">
        <span><strong>Niezbędne</strong>zapamiętanie Twojego wyboru</span>
        <span class="cookie-always">zawsze</span>
      </div>
      <label class="cookie-row">
        <span><strong>Marketingowe (Google Ads)</strong>pomiar skuteczności reklam</span>
        <input type="checkbox" class="cookie-switch" role="switch">
      </label>
      <button type="button" class="btn btn-outline full-width" data-choice="save">Zapisz wybór</button>
    </div>
    <div class="cookie-actions">
      <button type="button" class="btn btn-primary" data-choice="accept">Akceptuję</button>
      <button type="button" class="btn btn-primary" data-choice="reject">Odrzucam</button>
      <button type="button" class="cookie-more" aria-expanded="false" aria-controls="cookieSettings">Ustawienia</button>
    </div>`;
  document.body.append(banner);

  const settings = banner.querySelector('.cookie-settings');
  const more = banner.querySelector('.cookie-more');
  const marketingSwitch = banner.querySelector('.cookie-switch');

  const showSettings = open => {
    settings.hidden = !open;
    more.setAttribute('aria-expanded', String(open));
  };

  const decide = marketing => {
    saveChoice(marketing);
    if (marketing) enableAds();
    else disableAds();
    banner.hidden = true;
  };

  banner.addEventListener('click', event => {
    const button = event.target.closest('[data-choice]');
    if (!button) return;
    const choice = button.dataset.choice;
    decide(choice === 'accept' || (choice === 'save' && marketingSwitch.checked));
  });

  more.addEventListener('click', () => showSettings(settings.hidden));

  // „Ustawienia cookies” w stopce i na stronie polityki
  document.addEventListener('click', event => {
    if (!event.target.closest('[data-cookie-settings]')) return;
    const choice = readChoice();
    marketingSwitch.checked = Boolean(choice && choice.marketing);
    showSettings(true);
    banner.hidden = false;
    banner.querySelector('h2').focus();
  });

  const saved = readChoice();
  if (!saved) banner.hidden = false;
  else if (saved.marketing) enableAds();
})();
