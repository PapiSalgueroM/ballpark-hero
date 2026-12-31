// Additional expectations for clubManagerSiena2005.mjs --italy-edition.
// Keep the terms independent of the game data, including the existing
// Ascoli deal that should still return a third player to Livorno.
export const italyClubs = ['Cagliari', 'Livorno', 'Lazio', 'Inter Milan', 'Juventus', 'Reggina'];
export const italyContracts = [
  ['Zé Rodolpho', 'Livorno', 'Juventude', '2005-12-31'],
  ...[
    ['Fabián Carini', 'Cagliari', 'Inter Milan'],
    ['Francesco Coco', 'Livorno', 'Inter Milan'],
    ['Raffaele Palladino', 'Livorno', 'Juventus'],
    ['Paolo Acerbis', 'Livorno', 'AlbinoLeffe'],
    ['Giuseppe Colucci', 'Livorno', 'Hellas Verona'],
    ['Diego De Ascentis', 'Livorno', 'Torino'],
    ['Andrea Giallombardo', 'Lazio', 'Livorno'],
    ['Luca Vigiani', 'Reggina', 'Livorno'],
    ['Nicolás Córdova', 'Ascoli', 'Livorno'],
  ].map(terms => [...terms, '2006-06-30']),
];
