/* Registration is bundled only into the hosted Card Wizard build. */
(() => {
  if (!window.isSecureContext || !('serviceWorker' in navigator)) return;
  const workers = navigator.serviceWorker;
  let controller = workers.controller;
  let updateReady = false;

  // A phone can keep the same game window alive across multiple releases.
  // Refresh the lobby only. A run in progress keeps its current UI until relaunch.
  function refreshLobby() {
    if (updateReady && !document.hidden && window.CWP?.getPage() === 'lobby') {
      window.location.reload();
      return true;
    }
    return false;
  }
  workers.addEventListener('controllerchange', () => {
    if (controller && workers.controller) {
      updateReady = true;
      workers.controller.postMessage('cache-soundtrack');
      refreshLobby();
    }
    controller = workers.controller;
  });

  workers.register('./service-worker.js', { updateViaCache: 'none' })
    .then(() => workers.ready)
    .then(registration => {
      registration.active.postMessage('cache-soundtrack');
      function checkForUpdate() {
        if (document.hidden || refreshLobby() || registration.installing) return;
        // A failed check is harmless offline. Retry on the next connection or resume.
        registration.update().catch(() => {});
      }
      document.addEventListener('visibilitychange', checkForUpdate);
      window.addEventListener('online', checkForUpdate);
      checkForUpdate();
    })
    .catch(error => console.warn('Could not prepare offline play.', error));
})();
