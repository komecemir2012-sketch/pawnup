// 1.3.3 kararlılık (2026-12-13): maça dönüş, yeniden bağlanma, misafir metinleri
export const trStability = {
  'resume.banner': 'Süren bir maçın var: {name} ile.',
  'resume.go': 'Maça dön',
  'live.reconnecting': 'Bağlantı koptu. Hamlen yeniden gönderiliyor…',
  'live.offline': 'İnternet bağlantısı yok. Bağlantı gelince oyun kaldığı yerden sürer.',
  'play.guestUnrated': 'Misafir olarak botla oynadığın oyunlar puansızdır ve kaydedilmez.'
}

type StabilityKey = keyof typeof trStability

export const enStability: Record<StabilityKey, string> = {
  'resume.banner': 'You have a game in progress against {name}.',
  'resume.go': 'Back to game',
  'live.reconnecting': 'Connection lost. Resending your move…',
  'live.offline': 'No internet connection. The game continues where it left off once you are back online.',
  'play.guestUnrated': 'As a guest, your bot games are unrated and not saved.'
}

export const deStability: Record<StabilityKey, string> = {
  'resume.banner': 'Du hast eine laufende Partie gegen {name}.',
  'resume.go': 'Zurück zur Partie',
  'live.reconnecting': 'Verbindung verloren. Dein Zug wird erneut gesendet …',
  'live.offline': 'Keine Internetverbindung. Die Partie geht weiter, sobald du wieder online bist.',
  'play.guestUnrated': 'Als Gast sind deine Partien gegen Bots ungewertet und werden nicht gespeichert.'
}
