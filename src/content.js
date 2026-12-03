// tous les textes de l'appli (sujet explorateur)
// pas d'emoji, ca casse l'alignement dans le terminal

module.exports = {
  app: {
    name: 'Namib Cockpit',
    banner: [
      '███╗   ██╗ █████╗ ███╗   ███╗██╗██████╗',
      '████╗  ██║██╔══██╗████╗ ████║██║██╔══██╗',
      '██╔██╗ ██║███████║██╔████╔██║██║██████╔╝',
      '██║╚██╗██║██╔══██║██║╚██╔╝██║██║██╔══██╗',
      '██║ ╚████║██║  ██║██║ ╚═╝ ██║██║██████╔╝',
      '╚═╝  ╚═══╝╚═╝  ╚═╝╚═╝     ╚═╝╚═╝╚═════╝',
    ],
    bannerSide: [
      '',
      'COCKPIT DE L’EXPLORATEUR',
      'Mission « Seul dans le Namib »',
      '121 jours, un homme, un désert',
      '',
      '',
    ],
    // 3 lignes (regle du defi)
    pitch: [
      'Le cockpit numérique de l’explorateur : météo, constantes, alertes,',
      'sac de sortie, missions et contrôle de vigilance relayé au QG.',
      'En texte brut, pour une liaison satellite lente : un simple curl suffit.',
    ],
    team: 'Équipe NDI 2026',
    explorer: 'Stéphane',
    camp: { lat: -24.7275, lon: 15.3428, name: 'Camp de base, Sossusvlei' },
    utcOffset: 2,
  },

  // critical = obligatoire pour partir
  checklist: [
    { id: 'eau', cat: 'Eau et vivres', label: 'Eau : 20 L (5 L par jour)', detail: 'bidons pleins, pastilles', critical: true },
    { id: 'vivres', cat: 'Eau et vivres', label: 'Rations lyophilisées x 12', detail: '4 jours + 1 de réserve', critical: false },
    { id: 'sels', cat: 'Eau et vivres', label: 'Sels de réhydratation', detail: '10 sachets', critical: false },
    { id: 'radio', cat: 'Communication', label: 'Radio VHF', detail: 'batterie chargée, test canal 16', critical: true },
    { id: 'satphone', cat: 'Communication', label: 'Téléphone satellite', detail: 'chargé, batterie externe', critical: true },
    { id: 'balise', cat: 'Communication', label: 'Balise de détresse', detail: 'test d’émission effectué', critical: true },
    { id: 'gps', cat: 'Orientation', label: 'GPS + carte papier', detail: 'itinéraire, hélisurfaces', critical: true },
    { id: 'frontale', cat: 'Orientation', label: 'Lampe frontale', detail: 'piles de rechange', critical: false },
    { id: 'pharma', cat: 'Santé', label: 'Trousse de secours', detail: 'antivenin, pansements', critical: true },
    { id: 'abri', cat: 'Santé', label: 'Abri anti-UV', detail: 'bâche, sardines à sable', critical: false },
    { id: 'solaire', cat: 'Énergie', label: 'Panneau solaire pliable', detail: 'nettoyé, connectique vérifiée', critical: false },
    { id: 'qrx16', cat: 'Robots', label: 'Robot mule QrX16', detail: 'batterie, chenilles, retour auto', critical: true },
  ],

  missions: [
    { id: 'bilan', at: '06:30', cat: 'Santé', label: 'Bilan de santé : pouls, tension, poids' },
    { id: 'urine', at: '07:00', cat: 'Santé', label: 'Mesure de la densité urinaire (hydratation)' },
    { id: 'panneaux', at: '08:00', cat: 'Énergie', label: 'Désensabler les panneaux solaires' },
    { id: 'eolienne', at: '09:00', cat: 'Énergie', label: 'Contrôler l’éolienne et les batteries' },
    { id: 'ch2019', at: '10:00', cat: 'Robots', label: 'Vérifier les capteurs du robot CH2019' },
    { id: 'reserve', at: '12:00', cat: 'Camp', label: 'Relever la réserve d’eau du camp' },
    { id: 'meteo', at: '18:00', cat: 'Science', label: 'Relevé météo manuel et photos du ciel' },
    { id: 'journal', at: '20:00', cat: 'Camp', label: 'Journal de bord et envoi au QG' },
  ],

  // dans le desert : 6 L par jour minimum
  eau: { goalL: 6, sizes: [25, 50, 75, 100] },

  etats: {
    ok: { label: 'En forme', level: 'ok' },
    fatigue: { label: 'Fatigué', level: 'warn' },
    malaise: { label: 'Malaise, besoin d’aide', level: 'alert' },
  },

  // dist en m, angle en degres (0 = nord)
  radar: [
    { id: 'Q', label: 'QrX16, robot mule', dist: 35, angle: 120, color: 'bcyan' },
    { id: 'C', label: 'CH2019, sentinelle', dist: 60, angle: 250, color: 'bblue' },
    { id: 'S', label: 'Serpent détecté par CH2019', dist: 40, angle: 45, color: 'bred' },
    { id: 'H', label: 'Hélisurface', dist: 85, angle: 330, color: 'byellow' },
  ],
};
