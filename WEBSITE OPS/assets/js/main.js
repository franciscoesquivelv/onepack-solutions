/* ========================================
   ONEPACK SOLUTIONS - MAIN JS
   ======================================== */

document.addEventListener('DOMContentLoaded', () => {

  // ---- LOADER ----
  const loader = document.getElementById('loader');
  const loaderFill = document.querySelector('.loader-bar-fill');

  // El contenido se revela de inmediato: antes esperaba a un contador aleatorio
  // de 1.0 a 2.8 s con todo el .reveal-up en opacity 0.
  initAnimations();

  if (loader && loaderFill) {
    // La barra refleja la carga real de la pagina, no un progreso simulado
    loaderFill.style.width = '65%';

    const hideLoader = () => {
      loaderFill.style.width = '100%';
      setTimeout(() => loader.classList.add('hidden'), 200);
    };

    if (document.readyState === 'complete') {
      hideLoader();
    } else {
      window.addEventListener('load', hideLoader, { once: true });
      // Red de seguridad: si algun recurso externo cuelga, no dejar el loader puesto
      setTimeout(hideLoader, 1200);
    }
  }

  // ---- NAVBAR SCROLL ----
  const navbar = document.getElementById('navbar');
  if (navbar) {
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 50);
    }, { passive: true });
  }

  // ---- MOBILE NAV + BACKDROP ----
  const navToggle = document.getElementById('navToggle');
  const navLinks  = document.getElementById('navLinks');
  const backdrop  = document.getElementById('navBackdrop');

  function openNav() {
    navToggle.classList.add('active');
    navToggle.setAttribute('aria-expanded', 'true');
    navLinks.classList.add('open');
    if (backdrop) backdrop.classList.add('visible');
    document.body.style.overflow = 'hidden';
  }

  function closeNav() {
    navToggle.classList.remove('active');
    navToggle.setAttribute('aria-expanded', 'false');
    navLinks.classList.remove('open');
    if (backdrop) backdrop.classList.remove('visible');
    document.body.style.overflow = '';
  }

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      navLinks.classList.contains('open') ? closeNav() : openNav();
    });

    navLinks.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', closeNav);
    });
  }

  if (backdrop) {
    backdrop.addEventListener('click', closeNav);
  }

  // Escape cierra el menu y devuelve el foco al boton (accesibilidad de teclado)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navLinks && navLinks.classList.contains('open')) {
      closeNav();
      if (navToggle) navToggle.focus();
    }
  });

  // Al pasar a desktop con el menu abierto, el body quedaba con overflow bloqueado
  let navResizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(navResizeTimer);
    navResizeTimer = setTimeout(() => {
      if (window.innerWidth > 768 && navLinks && navLinks.classList.contains('open')) {
        closeNav();
      }
    }, 150);
  }, { passive: true });

  // ---- HERO CANVAS ----
  initHeroCanvas();

  // ---- SMOOTH SCROLL ----
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      const href = this.getAttribute('href');
      if (href === '#') return;
      // El skip-link debe mover el foco de verdad, no solo desplazar la vista
      if (this.classList.contains('skip-link')) return;
      e.preventDefault();
      const target = document.querySelector(href);
      if (target) {
        const y = target.getBoundingClientRect().top + window.pageYOffset - 80;
        window.scrollTo({ top: y, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      }
    });
  });

  // ---- CONTACT FORM ----
  const form = document.getElementById('contactForm');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const submitBtn  = document.getElementById('submitBtn');
      const msgEl      = document.getElementById('formMessage');
      const formData   = new FormData(form);

      submitBtn.disabled    = true;
      submitBtn.textContent = 'Enviando...';
      if (msgEl) { msgEl.hidden = true; msgEl.classList.remove('form-message--success', 'form-message--error'); }

      // Honeypot: si un bot llenó el campo oculto, no enviamos nada
      if (form.querySelector('[name="botcheck"]')?.checked || form.querySelector('[name="botcheck"]')?.value) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Enviar mensaje';
        return;
      }

      try {
        const res  = await fetch('https://api.web3forms.com/submit', { method: 'POST', body: formData });
        const data = await res.json();

        if (data.success) {
          // Zoho solo recibe el contacto cuando el correo ya salió, para no duplicar al reintentar
          sendToZohoCRM(form);
          trackEvent('generate_lead', { form_id: 'contacto', service: formData.get('service') || 'sin_seleccion', volume: formData.get('volume') || 'sin_seleccion', destination: formData.get('destination') || 'sin_seleccion', page_path: location.pathname });
          if (msgEl) {
            msgEl.classList.add('form-message--success');
            msgEl.textContent = 'Mensaje enviado. Te contactamos pronto.';
            msgEl.hidden = false;
          }
          form.reset();
        } else {
          throw new Error(data.message || 'Error al enviar');
        }
      } catch {
        trackEvent('form_error', { form_id: 'contacto', page_path: location.pathname });
        if (msgEl) {
          msgEl.classList.add('form-message--error');
          msgEl.textContent = 'No se pudo enviar. Escríbenos directamente a info@onepack.com.sv';
          msgEl.hidden = false;
        }
      } finally {
        submitBtn.disabled    = false;
        submitBtn.textContent = 'Enviar mensaje';
      }
    });
  }

  // ---- WHATSAPP SOURCE TAG ----
  const waOrigin = 'onepack.com.sv' + location.pathname.replace(/\/?index(\.html)?$/, '').replace(/\.html$/, '').replace(/\/$/, '');
  document.querySelectorAll('a[href*="wa.me/"]').forEach(link => {
    try {
      const url  = new URL(link.href);
      const text = url.searchParams.get('text');
      if (!text || text.includes('onepack.com.sv')) return;
      link.href = url.origin + url.pathname + '?text=' + encodeURIComponent(text + ' (desde ' + waOrigin + ')');
    } catch (err) {}
  });

  // ---- CONVERSION TRACKING ----
  document.addEventListener('click', (e) => {
    const link = e.target.closest && e.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (href.includes('wa.me/')) {
      trackEvent('whatsapp_click', { link_text: (link.textContent || '').trim().slice(0, 60), page_path: location.pathname, intent: link.dataset.intent || 'general' });
    } else if (href.startsWith('mailto:')) {
      trackEvent('email_click', { page_path: location.pathname });
    }
  });

  // ---- SOLUTIONS TABS ----
  initSolutionsTabs();

});

function trackEvent(name, params) {
  if (typeof gtag === 'function') gtag('event', name, params || {});
}

// ---- ZOHO CRM LEAD CAPTURE ----
function sendToZohoCRM(form) {
  const name    = form.querySelector('#name')?.value.trim()    || '';
  const company = form.querySelector('#company')?.value.trim() || '';
  const email   = form.querySelector('#email')?.value.trim()   || '';
  const phone   = form.querySelector('#phone')?.value.trim()   || '';
  const service = form.querySelector('#service')?.value        || '';
  const volume  = form.querySelector('#volume')?.selectedOptions[0]?.text      || '';
  const destino = form.querySelector('#destination')?.selectedOptions[0]?.text || '';
  const message = form.querySelector('#message')?.value.trim() || '';

  const spaceIdx  = name.indexOf(' ');
  const firstName = spaceIdx > -1 ? name.slice(0, spaceIdx) : '';
  const lastName  = spaceIdx > -1 ? name.slice(spaceIdx + 1) : name;

  const zohoData = new FormData();
  zohoData.append('xnQsjsdp', '7a61b17c18ae0aa6dcecec8a409788a340be7450d68082251863caa310f05499');
  zohoData.append('zc_gad', '');
  zohoData.append('xmIwtLD', 'd1b9a7d34e39df46c59ea4484c5eb03cd26f9a59efc23c03a2a0979c580895e1c88c27be7e529119d8d6099b9ed3692e');
  zohoData.append('actionType', 'TGVhZHM=');
  zohoData.append('returnURL', 'null');
  zohoData.append('aG9uZXlwb3Q', '');
  zohoData.append('Company', company || 'No especificada');
  zohoData.append('First Name', firstName);
  zohoData.append('Last Name', lastName || name || 'Sitio Web');
  zohoData.append('Email', email);
  zohoData.append('Phone', phone);
  zohoData.append('Lead Source', 'Manual');
  zohoData.append('Description', `Producto de interés: ${service || 'No seleccionado'}\nTarimas al mes: ${volume && !volume.startsWith('Selecciona') ? volume : 'No indicado'}\nDestino de las tarimas: ${destino && !destino.startsWith('Selecciona') ? destino : 'No indicado'}\n\nMensaje:\n${message}`);

  fetch('https://crm.zoho.com/crm/WebToLeadForm', { method: 'POST', body: zohoData, mode: 'no-cors' }).catch(() => {});
}

// ========================================
// INIT ANIMATIONS (called after loader)
// ========================================
function initAnimations() {
  initRevealOnScroll();
  initMetricCounters();
  initProductCardTilt();
}

// ---- REVEAL ON SCROLL ----
function initRevealOnScroll() {
  const reveals = document.querySelectorAll('.reveal-up');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const siblings = entry.target.parentElement.querySelectorAll('.reveal-up');
        const index    = Array.from(siblings).indexOf(entry.target);
        entry.target.style.transitionDelay = `${Math.min(index * 0.08, 0.4)}s`;
        entry.target.classList.add('revealed');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

  reveals.forEach(el => observer.observe(el));

  // Red de seguridad: .reveal-up arranca en opacity 0, asi que si el observer
  // no llega a disparar (viewport sin area, navegador raro) la pagina quedaria
  // en blanco. Pasado un momento, lo que siga oculto se muestra sin animacion.
  setTimeout(() => {
    reveals.forEach(el => {
      if (!el.classList.contains('revealed')) {
        el.style.transitionDelay = '0s';
        el.classList.add('revealed');
      }
    });
  }, 2000);
}

// Respeta la preferencia del sistema en las animaciones que corren desde JS,
// que el bloque CSS de prefers-reduced-motion no alcanza a cubrir
function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// ---- METRIC COUNTER ANIMATION ----
function initMetricCounters() {
  const metricNumbers = document.querySelectorAll('.metric-number[data-target]');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el     = entry.target;
        const target = parseInt(el.dataset.target);
        const suffix = el.dataset.suffix || '';
        const prefix = el.dataset.prefix || '';

        if (reducedMotion()) {
          el.textContent = prefix + target + suffix;
          observer.unobserve(el);
          return;
        }
        animateCounter(el, target, prefix, suffix);
        observer.unobserve(el);
      }
    });
  }, { threshold: 0.5 });

  metricNumbers.forEach(el => observer.observe(el));
}

function animateCounter(el, target, prefix, suffix) {
  const duration  = 2000;
  const startTime = performance.now();

  function update(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased    = 1 - Math.pow(1 - progress, 3);
    const current  = Math.round(eased * target);
    el.textContent = prefix + current + suffix;
    if (progress < 1) requestAnimationFrame(update);
  }

  requestAnimationFrame(update);
}

// ---- PRODUCT CARD TILT (desktop only) ----
function initProductCardTilt() {
  if (window.matchMedia('(hover: none)').matches) return;
  if (reducedMotion()) return;

  const cards = document.querySelectorAll('.product-card, .why-card');

  cards.forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect   = card.getBoundingClientRect();
      const x      = e.clientX - rect.left;
      const y      = e.clientY - rect.top;
      const cx     = rect.width  / 2;
      const cy     = rect.height / 2;
      const rotateX = ((y - cy) / cy) * -4;
      const rotateY = ((x - cx) / cx) *  4;

      card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-6px)`;
    });

    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  });
}

// ---- SOLUTIONS TABS ----
function initSolutionsTabs() {
  const tabBtns   = document.querySelectorAll('.solutions-tab-btn');
  const tabPanels = document.querySelectorAll('.solutions-tab-panel');

  if (!tabBtns.length || !tabPanels.length) return;

  function activateTab(btn, focus) {
    const target = btn.dataset.tab;

    // Update buttons (roving tabindex for WAI-ARIA tabs pattern)
    tabBtns.forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-selected', 'false');
      b.setAttribute('tabindex', '-1');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
    btn.setAttribute('tabindex', '0');
    if (focus) btn.focus();

    // Update panels
    tabPanels.forEach(panel => panel.classList.remove('active'));
    const activePanel = document.getElementById(`tab-${target}`);
    if (activePanel) activePanel.classList.add('active');

    // On mobile: scroll tab into view
    if (window.innerWidth <= 768) {
      btn.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
    }
  }

  tabBtns.forEach((btn, i) => {
    btn.addEventListener('click', () => activateTab(btn, false));

    // Arrow-key navigation between tabs
    btn.addEventListener('keydown', (e) => {
      let next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % tabBtns.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + tabBtns.length) % tabBtns.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabBtns.length - 1;
      if (next !== null) {
        e.preventDefault();
        activateTab(tabBtns[next], true);
      }
    });
  });
}

// ---- HERO CANVAS - PARTICLE NETWORK ----
function initHeroCanvas() {
  const canvas = document.getElementById('heroCanvas');
  if (!canvas) return;

  // Respect reduced-motion: skip the perpetual particle animation entirely.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const ctx = canvas.getContext('2d');
  let particles = [];
  let mouse = { x: -1000, y: -1000 };

  function resize() {
    canvas.width  = canvas.parentElement.offsetWidth;
    canvas.height = canvas.parentElement.offsetHeight;
    initParticles();
  }

  function initParticles() {
    particles = [];
    const count = Math.min(Math.floor((canvas.width * canvas.height) / 10000), 130);
    for (let i = 0; i < count; i++) {
      particles.push({
        x:       Math.random() * canvas.width,
        y:       Math.random() * canvas.height,
        vx:      (Math.random() - 0.5) * 0.45,
        vy:      (Math.random() - 0.5) * 0.45,
        radius:  Math.random() * 2 + 0.9,
        opacity: Math.random() * 0.45 + 0.2,
      });
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx   = particles[i].x - particles[j].x;
        const dy   = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 150) {
          const alpha = (1 - dist / 150) * 0.18;
          ctx.beginPath();
          ctx.strokeStyle = `rgba(255,103,29,${alpha})`;
          ctx.lineWidth   = 0.5;
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
    }

    particles.forEach(p => {
      const dx   = mouse.x - p.x;
      const dy   = mouse.y - p.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 180) {
        const force = (180 - dist) / 180;
        p.vx -= (dx / dist) * force * 0.018;
        p.vy -= (dy / dist) * force * 0.018;
      }

      p.x  += p.vx;
      p.y  += p.vy;
      p.vx *= 0.999;
      p.vy *= 0.999;

      if (p.x < 0 || p.x > canvas.width)  p.vx *= -1;
      if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,103,29,${p.opacity})`;
      ctx.fill();
    });

    if (mouse.x > 0) {
      const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 180);
      g.addColorStop(0, 'rgba(255,103,29,0.05)');
      g.addColorStop(1, 'rgba(255,103,29,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    requestAnimationFrame(draw);
  }

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  });

  canvas.addEventListener('mouseleave', () => {
    mouse.x = -1000;
    mouse.y = -1000;
  });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 200);
  }, { passive: true });

  resize();
  draw();
}

// ---- MOBILE STICKY BAR ----
const mobileStickyBar = document.getElementById('mobileStickyBar');
if (mobileStickyBar) {
  window.addEventListener('scroll', () => {
    if (window.scrollY > 300) {
      mobileStickyBar.classList.add('is-visible');
      document.body.classList.add('sticky-bar-visible');
    } else {
      mobileStickyBar.classList.remove('is-visible');
      document.body.classList.remove('sticky-bar-visible');
    }
  }, { passive: true });
}
