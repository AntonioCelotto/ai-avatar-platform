(() => {
  const idle = document.getElementById('mia-idle');
  const talk = document.getElementById('mia-talk');
  const portrait = document.querySelector('.portrait');
  const status = document.getElementById('miaStatus');
  let activeAudio = null;
  function play(video) { video.play().catch(() => {}); }
  function rest() {
    portrait.dataset.state = 'idle';
    talk.pause();
    if (!document.hidden) play(idle);
    status.textContent = 'Mia pronta · scrivi o premi Parla con Mia';
  }
  function speaking(audio) {
    if (activeAudio !== audio || audio.paused || audio.ended) return;
    talk.currentTime = 0;
    play(talk);
    portrait.dataset.state = 'speaking';
    status.textContent = 'Mia sta parlando…';
  }
  window.addEventListener('avatar-voice-unlock', () => {
    play(idle);
    // Both muted videos are primed by the same user gesture on mobile.
    play(talk);
    if (!activeAudio) talk.pause();
  });
  window.addEventListener('avatar-voice-audio', event => {
    const audio = event.detail.audio;
    activeAudio = audio;
    audio.addEventListener('playing', () => speaking(audio));
    audio.addEventListener('waiting', () => { if(activeAudio === audio) rest(); });
    for (const name of ['ended', 'pause', 'error']) {
      audio.addEventListener(name, () => { if(activeAudio === audio) {activeAudio = null; rest();} });
    }
  });
  window.addEventListener('avatar-voice-stop', () => { activeAudio = null; rest(); });
  for (const video of [idle, talk]) video.addEventListener('error', () => {
    status.textContent = 'Video Mia non disponibile. Menu e ordini restano utilizzabili.';
  });
  idle.addEventListener('loadeddata', () => { if(!activeAudio) rest(); }, {once:true});
  document.addEventListener('visibilitychange', () => {
    if(document.hidden) {idle.pause();talk.pause();} else rest();
  });
  rest();
})();

