(function () {
  var MIN = 250;
  var pages = ['/', '/lab/', '/lab/contentchoreography/', '/tinytype/', '/oblique-strategies/'];

  var form = document.getElementById('form');
  var input = document.getElementById('url');
  var stage = document.getElementById('stage');
  var frame = document.getElementById('testbed');
  var px = document.getElementById('px');
  var em = document.getElementById('em');
  var rootSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  var loaded = '';
  var spun = 0;

  function room() {
    return stage.clientWidth;
  }

  function show(width) {
    frame.style.width = width + 'px';
    px.textContent = width + 'px';
    em.textContent = parseFloat((width / rootSize).toFixed(4)) + 'em';
  }

  function spin() {
    var max = room();
    var min = Math.min(MIN, max);
    spun = Math.floor(Math.random() * (max - min + 1)) + min;
    show(spun);
  }

  function address() {
    var value = input.value.trim();
    if (!value) return null;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) value = 'https://' + value;
    try {
      var parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
    } catch (e) {
      return null;
    }
  }

  function load() {
    var next = address();
    if (!next) {
      input.setAttribute('aria-invalid', 'true');
      return false;
    }
    input.removeAttribute('aria-invalid');
    if (next !== loaded) {
      loaded = next;
      frame.src = next;
    }
    return true;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (load()) spin();
  });

  input.addEventListener('input', function () {
    input.removeAttribute('aria-invalid');
  });

  window.addEventListener('resize', function () {
    if (spun > room()) {
      spun = room();
      show(spun);
    }
  });

  input.value = location.origin + pages[Math.floor(Math.random() * pages.length)];
  load();
  spin();
})();
