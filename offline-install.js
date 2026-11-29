/* Registration is bundled only into the hosted Card Wizard build. */
(() => {
  if (!window.isSecureContext || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./service-worker.js')
    .then(() => navigator.serviceWorker.ready)
    .then(registration => registration.active.postMessage('cache-soundtrack'))
    .catch(error => console.warn('Could not prepare offline play.', error));
})();
