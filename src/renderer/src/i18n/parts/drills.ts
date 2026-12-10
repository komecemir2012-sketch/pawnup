// Görüş alıştırmaları (at mesafesi, saldırı altındaki taşlar) ve model oyun notları
export const trDrills = {
  'tool.knight': 'At kaç hamlede gider?',
  'tool.knightDesc': 'Atın bir kareden diğerine en az kaç hamlede gittiğini bul.',
  'tool.attacked': 'Hangi taşlar saldırı altında?',
  'tool.attackedDesc': 'Pozisyona bak, rakibin saldırdığı taşlarını işaretle.',
  'knight.q': 'At {from} karesinden {to} karesine en az kaç hamlede gider?',
  'knight.board': 'Tahtalı',
  'knight.blind': 'Tahtasız',
  'knight.path': 'Örnek yol: {path}',
  'knight.wrong': 'Yanlış. Doğru cevap: {n}',
  'att.qw': 'Sıra beyazda. Beyazın hangi taşları saldırı altında? Hepsini işaretle, sonra Kontrol et.',
  'att.qb': 'Sıra siyahta. Siyahın hangi taşları saldırı altında? Hepsini işaretle, sonra Kontrol et.',
  'att.check': 'Kontrol et',
  'att.none': 'Hiçbiri',
  'att.picked': 'İşaretlenen: {n}',
  'att.right': 'Doğru! Saldırı altındaki taşların hepsini buldun.',
  'att.rightNone': 'Doğru! Hiçbir taşın saldırı altında değil.',
  'att.wrong': 'Tam değil. Yeşil = doğru, kırmızı = saldırı altında değil, sarı = kaçırdığın.',
  'att.by': '{sq}: {list} saldırıyor',
  'guess.note': 'Hamle notu'
} as const

type DrillKey = keyof typeof trDrills

export const enDrills: Record<DrillKey, string> = {
  'tool.knight': 'Knight distance',
  'tool.knightDesc': 'Find the fewest knight moves from one square to another.',
  'tool.attacked': 'Which pieces are attacked?',
  'tool.attackedDesc': 'Look at the position and mark your pieces that the opponent attacks.',
  'knight.q': 'What is the fewest number of moves for a knight to go from {from} to {to}?',
  'knight.board': 'With board',
  'knight.blind': 'Blindfold',
  'knight.path': 'Example route: {path}',
  'knight.wrong': 'Wrong. The answer is {n}',
  'att.qw': 'White to move. Which white pieces are under attack? Mark all of them, then press Check.',
  'att.qb': 'Black to move. Which black pieces are under attack? Mark all of them, then press Check.',
  'att.check': 'Check',
  'att.none': 'None',
  'att.picked': 'Marked: {n}',
  'att.right': 'Correct! You found every attacked piece.',
  'att.rightNone': 'Correct! None of your pieces is attacked.',
  'att.wrong': 'Not quite. Green = correct, red = not attacked, yellow = missed.',
  'att.by': '{sq}: attacked by {list}',
  'guess.note': 'Move note'
}

export const deDrills: Record<DrillKey, string> = {
  'tool.knight': 'Springer-Distanz',
  'tool.knightDesc': 'Finde, in wie vielen Zügen der Springer mindestens von einem Feld zum anderen kommt.',
  'tool.attacked': 'Welche Figuren werden angegriffen?',
  'tool.attackedDesc': 'Schau dir die Stellung an und markiere deine Figuren, die der Gegner angreift.',
  'knight.q': 'In wie vielen Zügen kommt der Springer mindestens von {from} nach {to}?',
  'knight.board': 'Mit Brett',
  'knight.blind': 'Blind',
  'knight.path': 'Beispielweg: {path}',
  'knight.wrong': 'Falsch. Richtige Antwort: {n}',
  'att.qw': 'Weiß am Zug. Welche weißen Figuren werden angegriffen? Markiere alle und drücke dann Prüfen.',
  'att.qb': 'Schwarz am Zug. Welche schwarzen Figuren werden angegriffen? Markiere alle und drücke dann Prüfen.',
  'att.check': 'Prüfen',
  'att.none': 'Keine',
  'att.picked': 'Markiert: {n}',
  'att.right': 'Richtig! Du hast alle angegriffenen Figuren gefunden.',
  'att.rightNone': 'Richtig! Keine deiner Figuren wird angegriffen.',
  'att.wrong': 'Nicht ganz. Grün = richtig, Rot = nicht angegriffen, Gelb = übersehen.',
  'att.by': '{sq}: angegriffen von {list}',
  'guess.note': 'Zugkommentar'
}
