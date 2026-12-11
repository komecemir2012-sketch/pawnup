// Aşama 7: görünüm seçenekleri, hamle onayı, yedekleme
export const trPolish = {
  'board.purple': 'Mor',
  'board.rose': 'Gül',
  'pieces.pawnup': 'PawnUp',
  'pieces.merida': 'Merida',
  'pieces.celtic': 'Kelt',
  'pieces.simple': 'Sade',
  'pieces.cburnett': 'Klasik',
  'pieces.wood': 'Ahşap',
  'pieces.glyph': 'Simge',
  'pieces.letter': 'Harf',
  'settings.confirmMove': 'Hamleyi onayla (oyunlarda)',
  'settings.confirmMoveHint': 'Hamle, “Onayla”ya basınca oynanır. Yanlış tıklamaya karşı; ön hamleyi kapatır.',
  'play.confirmMove': 'Onayla',
  'play.cancelMove': 'Vazgeç',
  'data.title': 'Veri',
  'data.desc':
    'Oyunların, puanların, bulmaca geçmişin, repertuvarların, ders ilerlemen ve ayarların tek bir dosyaya yedeklenir. Dosyayı başka bir bilgisayara taşıyıp oradan geri yükleyebilirsin.',
  'data.counts': '{games} oyun · {puzzles} bulmaca denemesi · {cards} tekrar kartı · {reps} repertuvar',
  'data.export': 'Yedekle',
  'data.import': 'Geri yükle',
  'data.reset': 'Tüm verileri sıfırla',
  'data.exported': 'Yedek kaydedildi: {path}',
  'data.restored': 'Yedek geri yüklendi ({games} oyun).',
  'data.resetDone': 'Tüm veriler sıfırlandı.',
  'data.importAsk':
    'Seçeceğin yedek, şu anki tüm verilerinin yerine geçer. Önce mevcut verilerin otomatik bir kopyası alınır (veri klasöründeki “backups”). Devam edilsin mi?',
  'data.importGo': 'Dosya seç',
  'data.resetAsk':
    'Tüm oyunların, puanların, bulmaca geçmişin, repertuvarların, ilerlemen ve ayarların silinecek. Önce otomatik bir kopya alınır (veri klasöründeki “backups”). Emin misin?',
  'data.resetGo': 'Evet, sıfırla',
  'data.err.format': 'Bu dosya bir PawnUp yedeği değil.',
  'data.err.newer': 'Bu yedek daha yeni bir PawnUp sürümüyle alınmış. Önce uygulamayı güncelle.',
  'data.err.corrupt': 'Yedek dosyası bozuk; verilerin değiştirilmedi.',
  'data.err.io': 'Dosya okunamadı ya da yazılamadı.'
} as const
