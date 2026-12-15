// Things: pick something off the grid and it opens as a 3D model you can turn.
//
// The grid is plain links to #id. The model viewer in /things/viewer/ is used
// as supplied, in one iframe that is made on first open and then reused, so
// only the thing being looked at is ever loaded. Its poster stands in until
// the model has drawn, and stays for good where WebGL isn't available.
(function () {
  var viewer = document.querySelector('.thing-viewer');
  var links = Array.prototype.slice.call(document.querySelectorAll('.thing[data-thing]'));
  if (!viewer || !viewer.showModal || !links.length) return;

  var VIEWER = '/things/viewer/';
  var POSTER = 860 / 900;
  var ids = links.map(function (link) { return link.dataset.thing; });
  var stage = viewer.querySelector('.thing-viewer__stage');
  var poster = viewer.querySelector('.thing-viewer__poster');
  var nameEl = viewer.querySelector('#thing-viewer-name');
  var metaEl = viewer.querySelector('#thing-viewer-meta');
  var countEl = viewer.querySelector('.thing-viewer__count');
  var hint = viewer.querySelector('.thing-viewer__hint');
  var resetButton = viewer.querySelector('.thing-viewer__reset');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  var frame = null;
  var loaded = false;
  var current = null;
  var pushed = false; // opening added a history entry, so closing goes back over it
  var carrying = 0;
  var keyboard = false;
  var cameras = {};

  fetch(VIEWER + 'manifest.json')
    .then(function (response) { return response.json(); })
    .then(function (list) {
      list.forEach(function (thing) { cameras[thing.id] = thing.camera; });
      fit();
    })
    .catch(function () {});

  function thumbOf(id) {
    return links[ids.indexOf(id)].querySelector('img');
  }

  function inner(id) {
    try {
      return loaded ? frame.contentDocument.getElementById(id) : null;
    } catch (e) {
      return null;
    }
  }

  // The model fills whatever shape the stage is, but every poster was rendered
  // at 860 x 900. Size the poster so the two sit exactly on top of each other
  // and the change from still to live can't be seen.
  function fit() {
    var w = stage.clientWidth;
    var h = stage.clientHeight;
    if (!current || !w || !h) return;
    var camera = cameras[current];
    var height = camera
      ? h * Math.max(camera.height, camera.width / POSTER) / Math.max(camera.height, camera.width / (w / h))
      : Math.min(h, w / POSTER);
    poster.style.height = height + 'px';
    poster.style.width = height * POSTER + 'px';
  }

  function setMoved(moved) {
    hint.hidden = moved;
    resetButton.hidden = !moved;
  }

  // Show the model in place of the poster once the viewer has drawn this thing.
  function sync() {
    if (!loaded || carrying) return;
    var canvas = inner('item');
    var still = !canvas || canvas.tagName !== 'CANVAS';
    var ready = false;
    try {
      ready = frame.contentDocument.body.dataset.ready === current;
    } catch (e) {}
    viewer.toggleAttribute('data-still', still);
    viewer.toggleAttribute('data-live', !still && ready && viewer.open);
  }

  // The viewer outlines its canvas whenever script gives it focus. That is
  // right for someone on a keyboard, and noise for a mouse or a finger.
  function watchInput(win) {
    win.addEventListener('keydown', function () { setKeyboard(true); }, true);
    win.addEventListener('pointerdown', function () { setKeyboard(false); }, true);
  }

  function setKeyboard(on) {
    keyboard = on;
    try {
      if (loaded) frame.contentDocument.documentElement.toggleAttribute('data-quiet', !on);
    } catch (e) {}
  }

  function focusModel() {
    var canvas = inner('item');
    if (!canvas || !viewer.open) return;
    frame.contentWindow.focus();
    canvas.focus({ preventScroll: true });
  }

  function address(id) {
    return VIEWER + 'index.html?embed#' + id;
  }

  function point() {
    frame.title = nameEl.textContent + ', 3D model';
    if (loaded && frame.contentWindow.location.hash.slice(1) !== current) {
      // replace(), so the viewer's own hash never lands in the page history.
      frame.contentWindow.location.replace(address(current));
    }
  }

  function mount() {
    frame = document.createElement('iframe');
    frame.className = 'thing-viewer__frame';
    frame.addEventListener('load', function () {
      var doc = null;
      try {
        doc = frame.contentDocument;
      } catch (e) {}
      if (!doc || !doc.body) return;
      loaded = true;
      new MutationObserver(sync).observe(doc.body, { attributes: true, childList: true });

      var win = frame.contentWindow;
      var quiet = doc.createElement('style');
      quiet.textContent = '[data-quiet] canvas{outline:none}';
      doc.head.appendChild(quiet);
      watchInput(win);
      setKeyboard(keyboard);
      var touched = function () { if (viewer.hasAttribute('data-live')) setMoved(true); };
      win.addEventListener('pointerdown', touched);
      win.addEventListener('wheel', touched, { passive: true });
      win.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') close();
        else if (e.key !== 'Tab' && e.key !== 'Shift') touched();
      });

      if (current) point();
      sync();
      if (viewer.open && (document.activeElement === document.body || viewer.contains(document.activeElement))) {
        focusModel();
      }
    });
    frame.src = address(current);
    stage.appendChild(frame);
  }

  function show(id) {
    var i = ids.indexOf(id);
    var thumb = thumbOf(id);
    current = id;
    setMoved(false);
    viewer.removeAttribute('data-live');
    nameEl.textContent = links[i].querySelector('.thing__name').textContent;
    metaEl.textContent = links[i].querySelector('.thing__meta').textContent;
    countEl.textContent = ('0' + (i + 1)).slice(-2) + ' / ' + ('0' + ids.length).slice(-2);
    poster.src = thumb.currentSrc || thumb.src;
    fit();
    if (!frame) mount();
    point();
    // A thing reopened is already drawn. Give the viewer a few frames to
    // redraw it as it started before it replaces the poster.
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        requestAnimationFrame(sync);
      });
    });
  }

  // Where the browser can, carry the picture between the grid and the stage
  // instead of cutting from one to the other.
  function carry(from, to, update, after) {
    if (!document.startViewTransition || calm.matches) {
      update();
      if (after) after();
      return;
    }
    carrying++;
    if (from) from.style.viewTransitionName = 'thing';
    var done = function () {
      if (to) to.style.viewTransitionName = '';
      carrying--;
      sync();
      if (after) after();
    };
    document.startViewTransition(function () {
      if (from) from.style.viewTransitionName = '';
      update();
      if (to) to.style.viewTransitionName = 'thing';
    }).finished.then(done, done);
  }

  function open(id, instantly) {
    if (viewer.open) {
      show(id);
      return;
    }
    current = id;
    var update = function () {
      if (current !== id || viewer.open) return;
      viewer.showModal();
      stage.focus({ preventScroll: true }); // until the model is there to take it
      show(id);
    };
    if (instantly) {
      update();
      focusModel();
    } else {
      carry(thumbOf(id), poster, update, focusModel);
    }
  }

  function close() {
    var id = current;
    current = null;
    if (!viewer.open) return;
    // If it hasn't been turned, the poster can travel back to its place.
    var untouched = id && resetButton.hidden;
    if (untouched) viewer.removeAttribute('data-live');
    carry(untouched ? poster : null, untouched ? thumbOf(id) : null, function () {
      viewer.close();
    });
  }

  function step(by) {
    var id = ids[(ids.indexOf(current) + by + ids.length) % ids.length];
    history.replaceState(null, '', '#' + id);
    show(id);
  }

  function route(instantly) {
    var id = location.hash.slice(1);
    if (ids.indexOf(id) === -1) close();
    else if (id !== current) open(id, instantly);
  }

  viewer.addEventListener('close', function () {
    var home = inner('home');
    if (home) home.click(); // leave the model as it started, for next time
    viewer.removeAttribute('data-live');
    current = null;
    if (ids.indexOf(location.hash.slice(1)) > -1) {
      if (pushed) history.back();
      else history.replaceState(null, '', location.pathname + location.search);
    }
    pushed = false;
  });

  viewer.addEventListener('cancel', function (e) {
    e.preventDefault();
    close();
  });

  viewer.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    }
  });

  viewer.querySelector('.thing-viewer__close').addEventListener('click', close);

  resetButton.addEventListener('click', function () {
    var home = inner('home');
    if (home) home.click();
    setMoved(false);
    focusModel();
  });

  Array.prototype.forEach.call(viewer.querySelectorAll('[data-step]'), function (button) {
    button.addEventListener('click', function () {
      step(Number(button.dataset.step));
    });
  });

  new ResizeObserver(fit).observe(stage);
  watchInput(window);

  window.addEventListener('hashchange', function () {
    var was = current;
    route(false);
    if (!was && current) pushed = true;
  });

  route(true);
})();
