// Koddan taşınan metinler (bot adı, PGN başlıkları, varsayılan ad, dil ve notasyon ayarı)
export const trMisc = {
  'bot.level': 'Seviye {n}',
  'common.player': 'Oyuncu',
  'pgn.event.rated': '{app} — Dereceli',
  'pgn.event.training': '{app} — Antrenman',
  'pgn.event.friend': '{app} — Arkadaş maçı',
  'settings.notation': 'Hamle gösterimi',
  'settings.notationFigurine': 'Simgeler (♘f3)',
  'settings.notationLetters': 'Harfler ({example})',
  'pgn.invalid': 'PGN okunamadı: "{token}" civarında geçersiz ya da desteklenmeyen hamle.',
  'pgn.invalidGeneric': 'PGN okunamadı. Metni kontrol edip yeniden dene.'
} as const

type Dict = Record<keyof typeof trMisc, string>

export const enMisc: Dict = {
  'bot.level': 'Level {n}',
  'common.player': 'Player',
  'pgn.event.rated': '{app} — Rated',
  'pgn.event.training': '{app} — Training',
  'pgn.event.friend': '{app} — Friendly game',
  'settings.notation': 'Move notation',
  'settings.notationFigurine': 'Figurines (♘f3)',
  'settings.notationLetters': 'Letters ({example})',
  'pgn.invalid': 'Could not read the PGN: invalid or unsupported move near "{token}".',
  'pgn.invalidGeneric': 'Could not read the PGN. Check the text and try again.'
}

export const deMisc: Dict = {
  'bot.level': 'Stufe {n}',
  'common.player': 'Spieler',
  'pgn.event.rated': '{app} — Gewertet',
  'pgn.event.training': '{app} — Training',
  'pgn.event.friend': '{app} — Freundschaftspartie',
  'settings.notation': 'Zugnotation',
  'settings.notationFigurine': 'Figurensymbole (♘f3)',
  'settings.notationLetters': 'Buchstaben ({example})',
  'pgn.invalid': 'PGN konnte nicht gelesen werden: ungültiger oder nicht unterstützter Zug bei „{token}“.',
  'pgn.invalidGeneric': 'PGN konnte nicht gelesen werden. Prüfe den Text und versuch es erneut.'
}
