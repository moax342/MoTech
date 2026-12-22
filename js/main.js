/* ═══════════════════════════════════════════════════════════════════════════
   Mohammed Altoum — portfolio behaviour.
   No framework, no dependencies, no network calls. Every listener is bound
   here rather than inline so the page needs no script-src 'unsafe-inline'.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ══ 1. Language (EN ⇄ AR) ════════════════════════════════════════════════
     Both translations live on the element itself as data-en / data-ar, so a
     string can never drift away from the markup it belongs to. Attributes that
     also need translating carry data-{lang}-aria and data-{lang}-ph.

     The values are author-written static markup, and the page's CSP forbids
     inline scripts and handlers — but this is the one place markup is parsed
     at runtime, so it does not rely on either fact. setMarkup parses into a
     detached template and keeps only the handful of inline tags the copy
     actually uses, dropping every attribute and every other element. An
     injected <img onerror>, <script> or <iframe> does not survive it, whatever
     a future edit or a loosened CSP might allow. */
  var LANG_LABEL = { en: 'ع', ar: 'EN' };
  /* The copy only ever uses <strong>, <b> and <br>; <em>/<i> are allowed as
     equivalents. Anything else is either unwrapped to its text or, for the
     containers below whose text is code rather than prose, dropped whole. */
  var ALLOWED_TAGS = { STRONG: 1, B: 1, EM: 1, I: 1, BR: 1 };
  var DROP_WHOLE = { SCRIPT: 1, STYLE: 1, TEMPLATE: 1, NOSCRIPT: 1, IFRAME: 1,
                     OBJECT: 1, EMBED: 1, LINK: 1, META: 1, SVG: 1, MATH: 1 };

  function sanitise(node) {
    var child = node.firstChild;
    while (child) {
      var next = child.nextSibling;
      if (child.nodeType === 1) {                       /* element */
        if (DROP_WHOLE[child.tagName] === 1) {
          node.removeChild(child);
        } else if (ALLOWED_TAGS[child.tagName] !== 1) {
          /* Keep the text, drop the element and anything hanging off it. */
          node.replaceChild(document.createTextNode(child.textContent), child);
        } else {
          while (child.attributes.length) child.removeAttribute(child.attributes[0].name);
          sanitise(child);
        }
      } else if (child.nodeType !== 3) {                /* comment, CDATA, … */
        node.removeChild(child);
      }
      child = next;
    }
  }

  function setMarkup(el, html) {
    var tpl = document.createElement('template');
    tpl.innerHTML = html;
    sanitise(tpl.content);
    while (el.firstChild) el.removeChild(el.firstChild);
    el.appendChild(tpl.content);
  }

  function applyLang(lang) {
    root.setAttribute('lang', lang);
    root.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');

    $$('[data-' + lang + ']').forEach(function (el) {
      var val = el.getAttribute('data-' + lang);
      if (val === null) return;
      if (el.hasAttribute('data-i18n-content')) el.setAttribute('content', val);
      else setMarkup(el, val);
    });
    $$('[data-' + lang + '-aria]').forEach(function (el) {
      el.setAttribute(el.tagName === 'IMG' ? 'alt' : 'aria-label', el.getAttribute('data-' + lang + '-aria'));
    });
    $$('[data-' + lang + '-ph]').forEach(function (el) {
      el.setAttribute('placeholder', el.getAttribute('data-' + lang + '-ph'));
    });

    $$('.lang-btn').forEach(function (b) { b.textContent = LANG_LABEL[lang]; });
  }

  function toggleLang() {
    var next = root.getAttribute('lang') === 'ar' ? 'en' : 'ar';
    store.set('lang', next);
    applyLang(next);
    if (search) filterProjects();
    if (form) clearFeedback();
    paintScroll();
  }

  /* theme-init.js already set lang="ar" pre-paint; fill in the content now. */
  if (root.getAttribute('lang') === 'ar') applyLang('ar');

  /* ══ 2. Theme (dark ⇄ light) ═════════════════════════════════════════════ */
  function currentTheme() { return root.getAttribute('data-theme') || 'dark'; }

  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'light' ? '#FAF9F5' : '#101214');
    $$('.theme-btn').forEach(function (b) {
      b.setAttribute('aria-pressed', String(t === 'light'));
    });
  }

  function toggleTheme() {
    var next = currentTheme() === 'light' ? 'dark' : 'light';
    store.set('theme', next);
    applyTheme(next);
  }
  applyTheme(currentTheme());

  /* Keep following the OS until the visitor makes an explicit choice. */
  var mq = matchMedia('(prefers-color-scheme: light)');
  var onScheme = function (e) {
    var saved = store.get('theme');
    if (saved !== 'light' && saved !== 'dark') applyTheme(e.matches ? 'light' : 'dark');
  };
  if (mq.addEventListener) mq.addEventListener('change', onScheme);
  else if (mq.addListener) mq.addListener(onScheme);

  /* ══ 3. Mobile drawer ════════════════════════════════════════════════════ */
  var drawer = $('#drawer'), burger = $('#burger');

  /* The burger keeps a fixed "Menu" label; aria-expanded carries the state.
     Focus moves into the drawer on open and back to the burger on close, so a
     keyboard user never ends up tabbing through the page hidden behind it. */
  function setDrawer(open, returnFocus) {
    if (!drawer || !burger) return;
    if (drawer.classList.contains('open') === open) return;
    drawer.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    if (open) {
      var first = $('a,button', drawer);
      if (first) first.focus();
    } else if (returnFocus) {
      burger.focus();
    }
  }
  if (burger) {
    burger.addEventListener('click', function () {
      setDrawer(!drawer.classList.contains('open'));
    });
  }
  if (drawer) {
    function closeOutside(e) {
      if (!drawer.contains(e.target) && !burger.contains(e.target)) setDrawer(false);
    }
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('pointerdown', closeOutside);
    drawer.addEventListener('click', function (e) {
      if (e.target.closest('a,button')) setDrawer(false);
    });
  }
  addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setDrawer(false, true);
  });
  /* A drawer left open across the desktop breakpoint would hang over the page. */
  var wide = matchMedia('(min-width: 981px)');
  var onWide = function (e) { if (e.matches) setDrawer(false); };
  if (wide.addEventListener) wide.addEventListener('change', onWide);
  else if (wide.addListener) wide.addListener(onWide);

  /* ══ 4. Scroll chrome: nav border, back-to-top, active section ══════════ */
  var nav = $('#nav'), toTop = $('#toTop');
  var navLinks = $$('.nav-link');
  var sections = navLinks
    .map(function (a) { return $(a.getAttribute('href')); })
    .filter(Boolean);
  var ticking = false;
  function paintScroll() {
    ticking = false;
    if (!nav) return;
    nav.classList.toggle('stuck', scrollY > 8);
    if (toTop) toTop.classList.toggle('show', scrollY > innerHeight * 0.9);
    var active = sections[0];
    sections.forEach(function (section) {
      if (section.getBoundingClientRect().top <= innerHeight * 0.32) active = section;
    });
    if (scrollY + innerHeight >= root.scrollHeight - 1) active = sections[sections.length - 1];
    navLinks.concat($$('#drawer a[href^="#"]')).forEach(function (link) {
      var current = link.hash === '#' + active.id;
      link.classList.toggle('active', current);
      if (current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(paintScroll); }
  }, { passive: true });
  addEventListener('resize', paintScroll, { passive: true });

  paintScroll();
  if (toTop) {
    toTop.addEventListener('click', function () {
      $('.brand').focus({ preventScroll: true });
      scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });
  }

  /* ══ 5. Reveal on scroll ═════════════════════════════════════════════════ */
  root.classList.add('js');
  var revealables = $$('.rv');
  function revealAll() { revealables.forEach(function (el) { el.classList.add('in'); }); }

  if (reduced || !('IntersectionObserver' in window)) {
    revealAll();
  } else {
    /* Safety net: content is never left invisible, whatever the observer does. */
    setTimeout(revealAll, 4000);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    revealables.forEach(function (el) { io.observe(el); });
  }

  /* Search both translations so switching languages preserves the results. */
  var search = $('#projectSearch'), reset = $('.reset');
  var chips = $$('.chip'), cards = $$('.project');
  var category = 'all', projectIndex = [];
  function normalise(value) {
    return value.toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim();
  }
  function filterProjects() {
    var terms = normalise(search.value).split(' ');
    var shown = 0;
    cards.forEach(function (card, i) {
      var inCategory = category === 'all' || card.dataset.cats.split(' ').includes(category);
      card.hidden = !inCategory || !terms.every(function (term) { return projectIndex[i].includes(term); });
      if (!card.hidden) shown++;
    });
    chips.forEach(function (chip) {
      chip.setAttribute('aria-pressed', String(chip.dataset.filter === category));
    });
    reset.hidden = category === 'all' && !search.value;
    var arabic = root.lang === 'ar';
    $('#projCount').textContent = shown
      ? (arabic ? 'المشاريع المعروضة ' : 'Projects shown ') + shown + (arabic ? ' من ' : ' of ') + cards.length
      : (arabic ? 'لا توجد نتائج. جرّب كلمة أخرى أو امسح عوامل التصفية.' :
        'No matching projects. Try another keyword or clear the filters.');
  }
  function restoreProjects() {
    var params = new URLSearchParams(location.search);
    var requested = params.get('category');
    category = chips.some(function (chip) { return chip.dataset.filter === requested; }) ? requested : 'all';
    search.value = (params.get('q') || '').slice(0, search.maxLength);
    filterProjects();
  }
  function updateProjects() {
    filterProjects();
    var url = new URL(location.href);
    if (category === 'all') url.searchParams.delete('category');
    else url.searchParams.set('category', category);
    if (search.value.trim()) url.searchParams.set('q', search.value.trim());
    else url.searchParams.delete('q');
    url.hash = 'projects';
    if (location.protocol !== 'file:') history.replaceState(history.state, '', url);
  }
  if (search) {
    projectIndex = cards.map(function (card) {
      return normalise(card.textContent + ' ' + $$('[data-en]', card).map(function (el) {
        return el.dataset.en + ' ' + el.dataset.ar;
      }).join(' ').replace(/<[^>]*>/g, ' '));
    });
    search.addEventListener('input', updateProjects);
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        category = chip.dataset.filter;
        updateProjects();
      });
    });
    reset.addEventListener('click', function () {
      category = 'all';
      search.value = '';
      updateProjects();
      search.focus();
    });
    addEventListener('popstate', restoreProjects);
    restoreProjects();
    $('.filters').hidden = $('.project-tools').hidden = false;
  }

  /* Let visitors take a draft to webmail without requiring a mailto handler. */
  var form = $('#contactForm'), feedback = $('#copyStatus');
  function clearFeedback() {
    feedback.textContent = '';
    [form.elements.name, form.elements.message].forEach(function (field) {
      field.setCustomValidity('');
    });
  }
  function draft() {
    var fields = form.elements;
    [fields.name, fields.message].forEach(function (field) {
      if (!field.value.trim()) field.setCustomValidity(root.lang === 'ar' ?
        'يرجى تعبئة هذا الحقل.' : 'Please fill in this field.');
    });
    if (!form.reportValidity()) return;
    return fields.message.value.trim() + '\n\n— ' + fields.name.value.trim() + '\n' + fields.email.value.trim();
  }
  if (form) {
    form.hidden = false;
    form.addEventListener('input', clearFeedback);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var body = draft();
      if (!body) return;
      var subject = (root.lang === 'ar' ? 'استفسار من ' : 'Portfolio enquiry — ') + form.elements.name.value.trim();
      location.href = $('.clink[href^="mailto:"]').href +
        '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    });
    $('.copy-message').addEventListener('click', async function () {
      var body = draft();
      if (!body) return;
      try {
        await navigator.clipboard.writeText(body);
        feedback.textContent = root.lang === 'ar' ? 'تم نسخ الرسالة.' : 'Message copied.';
      } catch (error) {
        feedback.textContent = (root.lang === 'ar' ? 'انسخ النص يدوياً' : 'Select and copy the draft below') + '\n' + body;
      }
    });
  }

  /* ══ 9. Buttons ══════════════════════════════════════════════════════════ */
  $$('.theme-btn').forEach(function (b) { b.addEventListener('click', toggleTheme); });
  $$('.lang-btn').forEach(function (b) { b.addEventListener('click', toggleLang); });


  /* Collapsed sections (earlier roles) must make it onto paper too. */
  var closedForPrint = [];
  addEventListener('beforeprint', function () {
    revealAll();
    closedForPrint = $$('details:not([open])');
    closedForPrint.forEach(function (d) { d.open = true; });
  });
  addEventListener('afterprint', function () {
    closedForPrint.forEach(function (d) { d.open = false; });
    closedForPrint = [];
  });
})();
