// "Lisanslar / Hakkında" ekranı
export const trAbout = {
  'about.title': 'Lisanslar / Hakkında',
  'about.open': 'Lisanslar / Hakkında',
  'about.tagline': 'Çevrimdışı satranç eğitimi ve oyunu',
  'about.version': 'Sürüm {version}',
  'about.edition.store': 'Microsoft Store sürümü',
  'about.edition.desktop': 'Masaüstü sürümü',
  'about.edition.dev': 'Geliştirme sürümü',
  'about.licenseTitle': 'Hamle özgür yazılımdır',
  'about.licenseBody':
    'Hamle, GNU Genel Kamu Lisansı sürüm 3 veya (tercihinize göre) daha sonraki bir sürüm (GPL-3.0-or-later) koşullarıyla dağıtılır. Programı bu koşullara uyarak kopyalayabilir, değiştirebilir ve dağıtabilirsiniz. Program HİÇBİR GARANTİ olmaksızın sunulur.',
  'about.sourceTitle': 'Kaynak kodu',
  'about.sourceBody': 'Bu sürümün tam kaynak kodu şu adreste herkese açıktır:',
  'about.copy': 'Kopyala',
  'about.copied': 'Panoya kopyalandı',
  'about.privacyTitle': 'Gizlilik',
  'about.privacyBody':
    'Hamle hiçbir kişisel veri toplamaz ve internete bağlanmaz. Profillerin, oyunların ve ayarların yalnızca bu bilgisayarda saklanır.',
  'about.assetsTitle': 'İçerik ve görseller',
  'about.packagesTitle': 'Yazılım bileşenleri ({n})',
  'about.showText': 'Lisans metni',
  'about.hideText': 'Gizle',
  'about.fullLicense': 'GPL-3.0 tam metni',
  'about.back': 'Ayarlara dön'
} as const

export const enAbout: Partial<Record<keyof typeof trAbout, string>> = {
  'about.title': 'Licenses / About',
  'about.open': 'Licenses / About',
  'about.tagline': 'Offline chess training and play',
  'about.version': 'Version {version}',
  'about.edition.store': 'Microsoft Store edition',
  'about.edition.desktop': 'Desktop edition',
  'about.edition.dev': 'Development build',
  'about.licenseTitle': 'Hamle is free software',
  'about.licenseBody':
    'Hamle is distributed under the terms of the GNU General Public License version 3 or (at your option) any later version (GPL-3.0-or-later). You may copy, modify and distribute it under those terms. The program comes with ABSOLUTELY NO WARRANTY.',
  'about.sourceTitle': 'Source code',
  'about.sourceBody': 'The complete source code of this version is publicly available at:',
  'about.copy': 'Copy',
  'about.copied': 'Copied to clipboard',
  'about.privacyTitle': 'Privacy',
  'about.privacyBody':
    'Hamle collects no personal data and does not connect to the internet. Your profiles, games and settings are stored only on this computer.',
  'about.assetsTitle': 'Content and artwork',
  'about.packagesTitle': 'Software components ({n})',
  'about.showText': 'License text',
  'about.hideText': 'Hide',
  'about.fullLicense': 'Full GPL-3.0 text',
  'about.back': 'Back to settings'
}

export const deAbout: Partial<Record<keyof typeof trAbout, string>> = {
  'about.title': 'Lizenzen / Über',
  'about.open': 'Lizenzen / Über',
  'about.tagline': 'Schachtraining und Partien – komplett offline',
  'about.version': 'Version {version}',
  'about.edition.store': 'Microsoft-Store-Version',
  'about.edition.desktop': 'Desktop-Version',
  'about.edition.dev': 'Entwicklungsversion',
  'about.licenseTitle': 'Hamle ist freie Software',
  'about.licenseBody':
    'Hamle wird unter der GNU General Public License Version 3 oder (nach Ihrer Wahl) jeder späteren Version (GPL-3.0-or-later) verbreitet. Sie dürfen das Programm unter diesen Bedingungen kopieren, ändern und weitergeben. Das Programm wird OHNE JEDE GEWÄHRLEISTUNG bereitgestellt.',
  'about.sourceTitle': 'Quellcode',
  'about.sourceBody': 'Der vollständige Quellcode dieser Version ist öffentlich verfügbar unter:',
  'about.copy': 'Kopieren',
  'about.copied': 'In die Zwischenablage kopiert',
  'about.privacyTitle': 'Datenschutz',
  'about.privacyBody':
    'Hamle erhebt keine personenbezogenen Daten und stellt keine Internetverbindung her. Profile, Partien und Einstellungen werden nur auf diesem Computer gespeichert.',
  'about.assetsTitle': 'Inhalte und Grafiken',
  'about.packagesTitle': 'Softwarekomponenten ({n})',
  'about.showText': 'Lizenztext',
  'about.hideText': 'Ausblenden',
  'about.fullLicense': 'Vollständiger GPL-3.0-Text',
  'about.back': 'Zurück zu den Einstellungen'
}
