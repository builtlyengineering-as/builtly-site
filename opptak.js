/* Opptak: et skjermopptak i vindusramme med kapitler ved siden av.
 *
 * Markeringen er [data-opptak] med en <video muted loop playsinline controls preload="none">
 * (plakaten er bakgrunnsbilde via --plakat / --plakat-smal, kildene kan ha media="..."),
 * en .opptak-knapp (pause / spill av) og kapitler som <button data-fra="sekunder">.
 *
 * Uten skript: nettleserens egne kontroller, og ingenting lastes for noen trykker.
 * Med skript:  filmen hentes og spiller forst naar den er i bildet, stopper utenfor,
 *              og starter ikke av seg selv ved redusert bevegelse eller datasparing.
 *              Kapitlet som vises er markert, og et trykk paa et kapittel hopper dit.
 */
(function () {
  'use strict';
  var alle = document.querySelectorAll('[data-opptak]');
  if (!alle.length) return;

  var rolig = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var spar = !!(navigator.connection && navigator.connection.saveData);

  Array.prototype.forEach.call(alle, function (rot) {
    var video = rot.querySelector('video');
    if (!video || typeof video.play !== 'function') return;
    var knapp = rot.querySelector('.opptak-knapp');
    var kap = Array.prototype.slice.call(rot.querySelectorAll('[data-fra]'));
    var fra = kap.map(function (k) { return parseFloat(k.getAttribute('data-fra')) || 0; });

    var onsket = !rolig && !spar;   // skal filmen ga naar den er synlig
    var synlig = !('IntersectionObserver' in window);
    var bilde = 0;
    var aktiv = -1;

    // Smal skjerm har et eget utsnitt: <source media="..."> velges her ogsaa, for nettlesere som ikke leser media paa <source>.
    var kilder = video.querySelectorAll('source');
    for (var s = 0; s < kilder.length; s++) {
      var m = kilder[s].getAttribute('media');
      if (!m || !window.matchMedia || window.matchMedia(m).matches) { video.src = kilder[s].getAttribute('src'); break; }
    }

    video.removeAttribute('controls');
    video.muted = true;
    if (knapp) knapp.hidden = false;
    rot.classList.add('klar');

    function merk() {
      var t = video.currentTime || 0;
      var lengde = isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      var i = 0, n;
      for (n = 0; n < fra.length; n++) if (t >= fra[n] - 0.01) i = n;
      if (i !== aktiv) {
        aktiv = i;
        kap.forEach(function (k, m) {
          k.classList.toggle('aktiv', m === i);
          if (m === i) k.setAttribute('aria-current', 'true'); else k.removeAttribute('aria-current');
          if (m !== i) k.style.setProperty('--p', '0');
        });
      }
      if (kap[i]) {
        var slutt = i + 1 < fra.length ? fra[i + 1] : lengde;
        var p = slutt > fra[i] ? (t - fra[i]) / (slutt - fra[i]) : 0;
        kap[i].style.setProperty('--p', String(Math.max(0, Math.min(1, p))));
      }
    }

    function tikk() {
      bilde = 0;
      merk();
      if (!video.paused && !video.ended) bilde = requestAnimationFrame(tikk);
    }

    function tegn() {
      if (knapp) knapp.classList.toggle('stoppet', !onsket);
    }

    function oppdater() {
      tegn();
      if (onsket && synlig && !document.hidden) {
        var p = video.play();
        // Bare et avslag fra nettleseren (autostart ikke tillatt) betyr at brukeren maa trykke selv.
        // Et avbrudd fordi filmen ble rullet ut av bildet er ikke et avslag.
        if (p && typeof p.catch === 'function') p.catch(function (e) { if (e && e.name === 'NotAllowedError') { onsket = false; tegn(); } });
      } else {
        video.pause();
      }
    }

    video.addEventListener('playing', function () { if (!bilde) bilde = requestAnimationFrame(tikk); });
    video.addEventListener('timeupdate', merk);
    video.addEventListener('seeked', merk);
    video.addEventListener('loadedmetadata', merk);

    function veksle() { onsket = !onsket; oppdater(); }
    if (knapp) knapp.addEventListener('click', veksle);
    video.addEventListener('click', veksle);

    kap.forEach(function (k, i) {
      k.addEventListener('click', function () {
        var hopp = function () { try { video.currentTime = fra[i]; } catch (e) { /* ikke klar ennaa */ } merk(); };
        if (video.readyState >= 1) hopp();
        else { video.addEventListener('loadedmetadata', hopp, { once: true }); video.preload = 'auto'; video.load(); }
        if (!rolig) onsket = true;
        // Paa smal skjerm ligger kapitlene under filmen: ta filmen inn i bildet, ellers hopper den usett.
        if (!synlig && video.scrollIntoView) video.scrollIntoView({ block: 'nearest', behavior: rolig ? 'auto' : 'smooth' });
        oppdater();
      });
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (rader) {
        synlig = rader[rader.length - 1].isIntersecting;
        oppdater();
      }, { threshold: 0.35 }).observe(video);
    }
    document.addEventListener('visibilitychange', oppdater);

    merk();
    oppdater();
  });
})();
