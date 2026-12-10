const form = document.querySelector('#contact-form');

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const message = [
    'Ciao, vorrei prenotare una demo di MIA Yacht.',
    'Tipo di progetto: ' + data.get('project'),
    'Funzioni di interesse: ' + (String(data.get('features')).trim() || 'da definire'),
    'Email: ' + String(data.get('email')).trim(),
  ].join('\n');
  window.location.assign('https://wa.me/393457980259?text=' + encodeURIComponent(message));
});
