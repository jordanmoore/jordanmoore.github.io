(function () {
  var stage = document.getElementById('stage');
  var readout = document.getElementById('readout');
  var buttons = document.querySelectorAll('.contexts button');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var last = '';

  function report() {
    var px = Math.round(stage.getBoundingClientRect().width);
    var em = parseFloat((px / 16).toFixed(4));
    var text = (em <= 33.236 ? 'Small context' : 'Large context') + ', ' + px + 'px / ' + em + 'em';
    if (text !== last) {
      last = text;
      readout.textContent = text;
    }
  }

  function set(context) {
    stage.dataset.context = context;
    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.context === context));
    });
    report();
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      var context = b.dataset.context;
      if (stage.dataset.context === context) return;
      if (document.startViewTransition && !still.matches) {
        document.startViewTransition(function () { set(context); });
      } else {
        set(context);
      }
    });
  });

  if (window.ResizeObserver) new ResizeObserver(report).observe(stage);
  report();
})();
