// Every word Catchphrase shows, in English and Greek. (The phrases themselves are always English.)
(function (root) {
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const L = {
    en: {
      title: 'Catch<span>phrase</span> 🎬', titlePlain: 'Catchphrase', bigScreen: 'Big Screen', player: 'Player',
      tagline: 'Say what you see! 👀', subtitle: 'Say what you see!',
      rules: '👀 A picture builds up on the big screen — it shows an English phrase<br>📱 Pick the phrase on your phone — the quicker, the more points (one guess each!)<br>⭐ Get it first and play the Bonus Catchphrase: stop the light to remove a square, then guess the hidden phrase<br>🔺 Then the Pyramid Race: everyone climbs — first to the top wins 500!<br>🏆 Most points at the end wins!',
      scan: '📱 Scan to join!', orLink: 'or open the link and type the code', lateJoin: 'Join late? Code',
      waitingKids: 'Waiting for players… scan the QR code! 📱', remove: 'Remove',
      hLevel: '🎚️ Who is playing?', kids: '🧒 Kids', adults: '🧑 Adults', hRounds: '🔢 Rounds',
      start: ({ n }) => `▶ Start with ${pl(n, 'player', 'players')}`, waitingPlayers: 'Waiting for players…',
      newCode: '🔄 New game code', newCodeQ: 'Start a new game with a new code? Players will need to join again.', newCodeYes: 'New code', allGames: '🏠 All games',
      cancel: 'Cancel', soundOn: '🔊 Sound on', soundOff: '🔇 Sound off', fullScreen: '⛶ Full screen', langBtn: '🇬🇷 Ελληνικά',
      manage: '🛠️ Players', pause: '⏸️ Pause', resume: '▶️ Resume', skip: '⏭️ Next', end: '🏁 End game', endQ: 'End the game now and show the results?', endYes: 'End game',
      toLobby: '🏠 Back to lobby', playAgain: '🔁 Play again', close: 'Close', hostTools: '🛠️ Host tools', kick: 'Remove',
      round: ({ n, of }) => `Round ${n} of ${of}`, paused: '⏸️ Paused',
      sayWhatYouSee: 'Say what you see!', answersSoon: '👀 Watch the picture… answers coming!', locked: 'out',
      gotIt: ({ who, pts }) => `🎉 ${who} got it! +${pts}`, nobody: '😮 Nobody got it!', itWas: 'It was:',
      bonusTitle: '⭐ Bonus Catchphrase ⭐', bonusWorth: ({ n }) => `Worth ${n} points`,
      stopping: ({ who }) => `${who}, press STOP on your phone!`, guessingBonus: ({ who }) => `${who} is guessing…`,
      bonusWon: ({ who, pts }) => `🌟 ${who} solved the Bonus! +${pts}`, bonusMissed: '🙈 Not solved — the picture stays for the next bonus!',
      pyrTitle: '🔺 The Pyramid Race!', pyrRules: '👀 One picture for everyone — pick the phrase on your phone<br>⬆️ Right answer = climb one row (quicker = more points)<br>⭐ Fastest right answer gets +50<br>🏆 First to the top wins +500!',
      pyrPuzzle: ({ n }) => `🔺 Pyramid puzzle ${n}`, answeredN: ({ n, m }) => `🔒 ${n} of ${m} answered`, pyrNobody: '🤔 Nobody got that one — keep climbing!',
      pyrClimbing: '⬆️ Who climbs?', pyrUp: ({ who }) => `⬆️ ${who} climbs!`, pyrWhoFirst: '🥁 And who was the fastest…?', pyrFirst: ({ who, s }) => `⚡ FIRST! ${who} — ${s} s  ⭐ +50`,
      pyrSummit: ({ who }) => `🏆 ${who} reached the top! +500`, pyrPhone: 'Everyone climbs! Watch the big screen.', pyrYourRow: ({ n }) => `🔺 You are on row ${n} of 5`,
      pyrLocked: '🔒 Answer locked in! Watch the big screen…', pyrNotThis: 'Not this time — keep going!', pyrClimbed: ({ n }) => `⬆️ You climbed to row ${n}!`,
      pyrYouTop: '🏆 You reached the top!', pyrYouFirst: '⭐ You were the fastest! +50',
      bonusGone: '😮 All squares gone and nobody got it!', finalTitle: '🏆 Final scores', winnerIs: ({ who }) => `Winner: ${who}`,
      pts: ({ n }) => `${n} pts`, points: ({ n }) => pl(n, 'point', 'points'),
      // phone
      gameCode: 'Game code (on the big screen)', name: "What's your name?", namePh: 'Your name', pickAvatar: 'Pick your avatar', join: 'Join the game! 🎬',
      typeCode: 'Type the game code', typeName: 'Type your name', pickAv: 'Pick an avatar',
      youreIn: "You're in! 🎉", lookBig: 'Look at the big screen', playersN: ({ n }) => pl(n, 'player', 'players'),
      watchPic: 'Watch the big screen…', answersComing: 'Answers coming in a moment!', pickPhrase: 'What phrase is it?',
      youLocked: '❌ Not that one! Wait for the next picture.', youGot: ({ pts }) => `🎉 You got it! +${pts}`,
      otherGot: ({ who }) => `${who} got it!`, wasIt: ({ a }) => `It was: ${a}`,
      pressStop: 'Press STOP to remove a square!', stopBtn: '🛑 STOP', otherStopping: ({ who }) => `${who} is removing a square…`,
      yourBonus: '⭐ Your Bonus! What is the hidden phrase?', otherBonus: ({ who }) => `${who} is guessing the bonus… 🤞`,
      youSolved: ({ pts }) => `🌟 You solved the Bonus! +${pts}`, otherSolved: ({ who }) => `${who} solved the Bonus!`,
      youWon: '👑 You won!', youPlace: ({ ord }) => `${ord} place`, yourPoints: ({ n }) => `You have ${pl(n, 'point', 'points')}`,
      'err.notYet': 'Wait for the answers!', 'err.paused': 'The game is paused ⏸️', 'err.locked': 'You already had your guess!', 'err.notYou': "It's not your turn for that.",
      'err.notNow': 'Not right now.', 'err.full': 'The game is full.', 'err.name': 'Type your name', 'err.nameTaken': 'That name is taken — try another!',
      'err.noPlayers': 'Wait for players to join.', 'err.nogame': 'No game with that code.', 'err.nothost': 'Only the big screen can do that.',
      'err.rejoin': 'Please join again.', 'err.running': 'The game has already started.',
    },
    el: {
      title: 'Catch<span>phrase</span> 🎬', titlePlain: 'Catchphrase', bigScreen: 'Μεγάλη οθόνη', player: 'Παίκτης',
      tagline: 'Πες αυτό που βλέπεις! 👀', subtitle: 'Πες αυτό που βλέπεις!',
      rules: '👀 Μια εικόνα σχηματίζεται στη μεγάλη οθόνη — δείχνει μια αγγλική φράση<br>📱 Διάλεξε τη φράση στο κινητό — όσο πιο γρήγορα, τόσο περισσότεροι πόντοι (μία προσπάθεια ο καθένας!)<br>⭐ Το βρήκες πρώτα εσύ; Παίζεις το Bonus Catchphrase: σταμάτα το φως για να φύγει ένα τετράγωνο και μάντεψε την κρυμμένη φράση<br>🔺 Μετά, ο Αγώνας της Πυραμίδας: όλοι σκαρφαλώνουν — όποιος φτάσει πρώτος στην κορυφή κερδίζει 500!<br>🏆 Κερδίζει όποιος έχει τους περισσότερους πόντους στο τέλος!',
      scan: '📱 Σκάναρε για να μπεις!', orLink: 'ή άνοιξε τον σύνδεσμο και γράψε τον κωδικό', lateJoin: 'Ήρθες αργότερα; Κωδικός',
      waitingKids: 'Περιμένουμε παίκτες… σκανάρετε τον κωδικό QR! 📱', remove: 'Αφαίρεση',
      hLevel: '🎚️ Ποιοι παίζουν;', kids: '🧒 Παιδιά', adults: '🧑 Μεγάλοι', hRounds: '🔢 Γύροι',
      start: ({ n }) => `▶ Ξεκίνα με ${pl(n, 'παίκτη', 'παίκτες')}`, waitingPlayers: 'Περιμένουμε παίκτες…',
      newCode: '🔄 Νέος κωδικός', newCodeQ: 'Νέο παιχνίδι με νέο κωδικό; Οι παίκτες θα πρέπει να μπουν ξανά.', newCodeYes: 'Νέος κωδικός', allGames: '🏠 Όλα τα παιχνίδια',
      cancel: 'Άκυρο', soundOn: '🔊 Ήχος: ναι', soundOff: '🔇 Ήχος: όχι', fullScreen: '⛶ Πλήρης οθόνη', langBtn: '🇬🇧 English',
      manage: '🛠️ Παίκτες', pause: '⏸️ Παύση', resume: '▶️ Συνέχεια', skip: '⏭️ Επόμενο', end: '🏁 Τέλος', endQ: 'Να τελειώσει τώρα το παιχνίδι και να δείξει τα αποτελέσματα;', endYes: 'Τέλος',
      toLobby: '🏠 Πίσω στην αρχή', playAgain: '🔁 Ξανά', close: 'Κλείσιμο', hostTools: '🛠️ Εργαλεία', kick: 'Αφαίρεση',
      round: ({ n, of }) => `Γύρος ${n} από ${of}`, paused: '⏸️ Παύση',
      sayWhatYouSee: 'Πες αυτό που βλέπεις!', answersSoon: '👀 Κοίτα την εικόνα… οι απαντήσεις έρχονται!', locked: 'εκτός',
      gotIt: ({ who, pts }) => `🎉 Το βρήκε: ${who}! +${pts}`, nobody: '😮 Κανείς δεν το βρήκε!', itWas: 'Ήταν:',
      bonusTitle: '⭐ Bonus Catchphrase ⭐', bonusWorth: ({ n }) => `Αξίζει ${n} πόντους`,
      stopping: ({ who }) => `${who}, πάτα STOP στο κινητό!`, guessingBonus: ({ who }) => `Μαντεύει: ${who}…`,
      bonusWon: ({ who, pts }) => `🌟 Το Bonus το έλυσε: ${who}! +${pts}`, bonusMissed: '🙈 Δεν λύθηκε — η εικόνα μένει για το επόμενο Bonus!',
      pyrTitle: '🔺 Ο Αγώνας της Πυραμίδας!', pyrRules: '👀 Μία εικόνα για όλους — διάλεξε τη φράση στο κινητό<br>⬆️ Σωστή απάντηση = ανεβαίνεις μία σειρά (πιο γρήγορα = περισσότεροι πόντοι)<br>⭐ Η πιο γρήγορη σωστή απάντηση παίρνει +50<br>🏆 Όποιος φτάσει πρώτος στην κορυφή κερδίζει +500!',
      pyrPuzzle: ({ n }) => `🔺 Γρίφος πυραμίδας ${n}`, answeredN: ({ n, m }) => `🔒 Απάντησαν ${n} από ${m}`, pyrNobody: '🤔 Κανείς δεν το βρήκε — συνεχίζουμε!',
      pyrClimbing: '⬆️ Ποιοι ανεβαίνουν;', pyrUp: ({ who }) => `⬆️ Ανεβαίνει: ${who}!`, pyrWhoFirst: '🥁 Και ποιο ήταν το πιο γρήγορο χέρι…;', pyrFirst: ({ who, s }) => `⚡ ΤΟ ΠΙΟ ΓΡΗΓΟΡΟ ΧΕΡΙ: ${who} — ${s} δ.  ⭐ +50`,
      pyrSummit: ({ who }) => `🏆 Στην κορυφή: ${who}! +500`, pyrPhone: 'Όλοι σκαρφαλώνουν! Κοίτα τη μεγάλη οθόνη.', pyrYourRow: ({ n }) => `🔺 Είσαι στη σειρά ${n} από 5`,
      pyrLocked: '🔒 Η απάντηση κλείδωσε! Κοίτα τη μεγάλη οθόνη…', pyrNotThis: 'Όχι αυτή τη φορά — συνέχισε!', pyrClimbed: ({ n }) => `⬆️ Ανέβηκες στη σειρά ${n}!`,
      pyrYouTop: '🏆 Έφτασες στην κορυφή!', pyrYouFirst: '⭐ Ήσουν το πιο γρήγορο χέρι! +50',
      bonusGone: '😮 Έφυγαν όλα τα τετράγωνα και κανείς δεν το βρήκε!', finalTitle: '🏆 Τελικό σκορ', winnerIs: ({ who }) => `Νίκη για: ${who}`,
      pts: ({ n }) => `${n} π.`, points: ({ n }) => pl(n, 'πόντος', 'πόντοι'),
      gameCode: 'Κωδικός παιχνιδιού (στη μεγάλη οθόνη)', name: 'Πώς σε λένε;', namePh: 'Το όνομά σου', pickAvatar: 'Διάλεξε φατσούλα', join: 'Μπες στο παιχνίδι! 🎬',
      typeCode: 'Γράψε τον κωδικό', typeName: 'Γράψε το όνομά σου', pickAv: 'Διάλεξε φατσούλα',
      youreIn: 'Είσαι μέσα! 🎉', lookBig: 'Κοίτα τη μεγάλη οθόνη', playersN: ({ n }) => pl(n, 'παίκτης', 'παίκτες'),
      watchPic: 'Κοίτα τη μεγάλη οθόνη…', answersComing: 'Οι απαντήσεις έρχονται σε λίγο!', pickPhrase: 'Ποια φράση είναι;',
      youLocked: '❌ Όχι αυτό! Περίμενε την επόμενη εικόνα.', youGot: ({ pts }) => `🎉 Το βρήκες! +${pts}`,
      otherGot: ({ who }) => `Το βρήκε: ${who}!`, wasIt: ({ a }) => `Ήταν: ${a}`,
      pressStop: 'Πάτα STOP για να φύγει ένα τετράγωνο!', stopBtn: '🛑 STOP', otherStopping: ({ who }) => `Βγάζει τετράγωνο: ${who}…`,
      yourBonus: '⭐ Το Bonus είναι δικό σου! Ποια είναι η κρυμμένη φράση;', otherBonus: ({ who }) => `Μαντεύει το Bonus: ${who}… 🤞`,
      youSolved: ({ pts }) => `🌟 Έλυσες το Bonus! +${pts}`, otherSolved: ({ who }) => `Το Bonus το έλυσε: ${who}!`,
      youWon: '👑 Κέρδισες!', youPlace: ({ ord }) => `${ord} θέση`, yourPoints: ({ n }) => `Έχεις ${pl(n, 'πόντο', 'πόντους')}`,
      'err.notYet': 'Περίμενε τις απαντήσεις!', 'err.paused': 'Το παιχνίδι είναι σε παύση ⏸️', 'err.locked': 'Έχεις ήδη απαντήσει!', 'err.notYou': 'Δεν είναι η σειρά σου γι’ αυτό.',
      'err.notNow': 'Όχι τώρα.', 'err.full': 'Το παιχνίδι είναι γεμάτο.', 'err.name': 'Γράψε το όνομά σου', 'err.nameTaken': 'Αυτό το όνομα υπάρχει ήδη — δοκίμασε άλλο!',
      'err.noPlayers': 'Περίμενε να μπουν παίκτες.', 'err.nogame': 'Δεν υπάρχει παιχνίδι με αυτόν τον κωδικό.', 'err.nothost': 'Μόνο η μεγάλη οθόνη μπορεί να το κάνει αυτό.',
      'err.rejoin': 'Μπες ξανά, παρακαλώ.', 'err.running': 'Το παιχνίδι έχει ήδη ξεκινήσει.',
    },
  };
  const ORD = {
    en: (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'),
    el: (n) => n + 'η',
  };
  function makeT(lang) {
    const dict = L[lang] || L.en;
    return (key, p = {}) => {
      const s = key in dict ? dict[key] : L.en[key];
      if (s === undefined) return key;
      if (typeof s === 'function') return s(p);
      return s.replace(/\{(\w+)\}/g, (_, k) => (p[k] !== undefined ? p[k] : ''));
    };
  }
  root.QI18N = { L, ORD, makeT };
})(window);
