// Preview page only (not part of the app's repository): the app requires a photo before it can
// be used, and photo measuring may not load on this preview host. Here the welcome screen does
// not open by itself, can be closed when opened from a button, and the mannequin starts dressed.
(function () {
  const original = openBodyDialog;
  openBodyDialog = function (fromButton) {
    if (!fromButton) return; // the app's automatic open on load passes nothing; buttons pass their click event
    original();
    photoRequired = false;
    document.querySelectorAll('#body-dialog .close, #go-manual').forEach((e) => (e.hidden = false));
  };
  document.getElementById('btn-body').onclick = openBodyDialog;
  if (!Object.keys(worn).length && PRODUCT['st-tee'] && PRODUCT['st-jeans']) { wear(PRODUCT['st-tee']); wear(PRODUCT['st-jeans']); }
})();
