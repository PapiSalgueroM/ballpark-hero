// RSSSF, Italian Cup 2005/06, 2006/07 and 2007/08 (italcup06 to
// italcup08). Each consecutive pair of winners feeds the next slot,
// first winner hosting first. The 2008 final is at a fixed venue in Rome.
// MMDD is the original date of the slot. No historical scores are inputs.
type Tie = [first: string, second: string, leg1: string] | [first: string, second: string, leg1: string, leg2: string];
type Draw = { last16: Tie[]; quarters: string[][]; semis: string[][]; final: string[] };

// RSSSF, Roberto Di Maggio, italcup09. The winners stay in their
// bracket slots. Only the semi-finals have return legs. Keep the
// original draw table separate for existing careers.
export const coppa2008: Draw = {
  last16: [
    ['AC Milan', 'Lazio', '1203'], ['Fiorentina', 'Torino', '1217'],
    ['Juventus', 'Catania', '0114'], ['Napoli', 'Salernitana', '1112'],
    ['Udinese', 'Reggina', '1112'], ['Sampdoria', 'Empoli', '1112'],
    ['Inter Milan', 'Genoa', '0113'], ['Roma', 'Bologna', '1217'],
  ],
  quarters: [['0122'], ['0204'], ['0121'], ['0121']],
  semis: [['0303', '0422'], ['0304', '0423']], final: ['0513'],
};

export const coppaDraws: Partial<Record<number, Draw>> = {
  2005: {
    last16: [
      ['AC Milan', 'Brescia', '1129', '0111'], ['Bari', 'Palermo', '1207', '0110'],
      ['Fiorentina', 'Juventus', '1201', '0110'], ['Napoli', 'Roma', '1208', '0111'],
      ['Lazio', 'Cittadella', '1208', '0112'], ['Parma', 'Inter Milan', '1130', '0112'],
      ['Atalanta', 'Udinese', '1130', '0111'], ['Cagliari', 'Sampdoria', '1208', '0111'],
    ],
    quarters: [['0125', '0131'], ['0126', '0201'], ['0124', '0202'], ['0125', '0201']],
    semis: [['0322', '0412'], ['0322', '0411']], final: ['0503', '0511'],
  },
  2006: {
    last16: [
      ['AC Milan', 'Brescia', '1108', '1128'], ['Arezzo', 'Livorno', '1108', '1206'],
      ['Triestina', 'Roma', '1108', '1129'], ['Napoli', 'Parma', '1109', '1207'],
      ['Sampdoria', 'Palermo', '1108', '1130'], ['Reggina', 'Chievo Verona', '1108', '1130'],
      ['Empoli', 'Genoa', '1108', '1206'], ['Messina', 'Inter Milan', '1109', '1129'],
    ],
    quarters: [['0111', '0118'], ['0110', '0117'], ['0110', '0117'], ['0109', '0117']],
    semis: [['0125', '0131'], ['0124', '0201']], final: ['0509', '0517'],
  },
  2007: {
    last16: [
      ['Cagliari', 'Sampdoria', '1212', '0116'], ['Torino', 'Roma', '1219', '0116'],
      ['Udinese', 'Palermo', '1219', '0116'], ['AC Milan', 'Catania', '1220', '0116'],
      ['Reggina', 'Inter Milan', '1219', '0117'], ['Empoli', 'Juventus', '1206', '0115'],
      ['Lazio', 'Napoli', '1219', '0117'], ['Ascoli', 'Fiorentina', '1211', '0116'],
    ],
    quarters: [['0123', '0129'], ['0123', '0130'], ['0123', '0130'], ['0124', '0130']],
    semis: [['0416', '0508'], ['0416', '0507']], final: ['0524'],
  },
};

// RSSSF tablesi/ital2010.html through ital2026.html, section coppa.
// soccerCareerCoppaSources.mjs checks the slots against all 289 games.
// Keep the archived dates separate from the simulation's moved dates.
export const latestItalianCup = 2025;
export type ItalianCupThrough = 2008 | 2018 | typeof latestItalianCup;
export const italianCupDraws: Partial<Record<number, Draw>> = {
  2008: coppa2008,
  2009: {
    last16: [
      ['Roma', 'Triestina', '0112'], ['Genoa', 'Catania', '0113'],
      ['AC Milan', 'Novara', '0113'], ['Udinese', 'Lumezzane', '0114'],
      ['Inter Milan', 'Livorno', '1216'], ['Juventus', 'Napoli', '0113'],
      ['Fiorentina', 'Chievo Verona', '0114'], ['Lazio', 'Palermo', '0114'],
    ],
    quarters: [['0126'], ['0127'], ['0128'], ['0120']], semis: [['0204', '0421'], ['0203', '0413']], final: ['0505'],
  },
  2010: {
    last16: [
      ['Juventus', 'Catania', '0113'], ['Roma', 'Lazio', '0119'],
      ['Napoli', 'Bologna', '0118'], ['Inter Milan', 'Genoa', '0112'],
      ['Sampdoria', 'Udinese', '0119'], ['AC Milan', 'Bari', '0120'],
      ['Palermo', 'Chievo Verona', '0112'], ['Parma', 'Fiorentina', '1214'],
    ],
    quarters: [['0127'], ['0126'], ['0126'], ['0125']], semis: [['0419', '0511'], ['0420', '0510']], final: ['0529'],
  },
  2011: {
    last16: [
      ['Udinese', 'Chievo Verona', '0111'], ['Palermo', 'Siena', '1213'],
      ['Napoli', 'Cesena', '0112'], ['Inter Milan', 'Genoa', '0119'],
      ['AC Milan', 'Novara', '0118'], ['Lazio', 'Hellas Verona', '0110'],
      ['Juventus', 'Bologna', '1208'], ['Roma', 'Fiorentina', '0111'],
    ],
    quarters: [['0125'], ['0125'], ['0126'], ['0124']], semis: [['0209', '0321'], ['0208', '0320']], final: ['0520'],
  },
  2012: {
    last16: [
      ['Udinese', 'Fiorentina', '1219'], ['Roma', 'Atalanta', '1211'],
      ['Inter Milan', 'Hellas Verona', '1218'], ['Napoli', 'Bologna', '1219'],
      ['Juventus', 'Cagliari', '1212'], ['AC Milan', 'Reggina', '1213'],
      ['Lazio', 'Siena', '1219'], ['Parma', 'Catania', '1212'],
    ],
    quarters: [['0116'], ['0115'], ['0109'], ['0108']], semis: [['0123', '0417'], ['0122', '0129']], final: ['0526'],
  },
  2013: {
    last16: [
      ['Roma', 'Sampdoria', '0109'], ['Juventus', 'Avellino', '1218'],
      ['Napoli', 'Atalanta', '0115'], ['Lazio', 'Parma', '0114'],
      ['AC Milan', 'Spezia', '0115'], ['Udinese', 'Inter Milan', '0109'],
      ['Fiorentina', 'Chievo Verona', '0108'], ['Catania', 'Siena', '0115'],
    ],
    quarters: [['0121'], ['0129'], ['0122'], ['0123']], semis: [['0205', '0212'], ['0204', '0211']], final: ['0503'],
  },
  2014: {
    last16: [
      ['AC Milan', 'Sassuolo', '0113'], ['Torino', 'Lazio', '0114'],
      ['Napoli', 'Udinese', '0122'], ['Inter Milan', 'Sampdoria', '0121'],
      ['Parma', 'Cagliari', '0114'], ['Juventus', 'Hellas Verona', '0115'],
      ['Roma', 'Empoli', '0120'], ['Fiorentina', 'Atalanta', '0121'],
    ],
    quarters: [['0127'], ['0204'], ['0128'], ['0203']], semis: [['0304', '0408'], ['0305', '0407']], final: ['0520'],
  },
  2015: {
    last16: [
      ['Roma', 'Spezia', '1216'], ['Genoa', 'Alessandria', '1215'],
      ['Sampdoria', 'AC Milan', '1217'], ['Fiorentina', 'Carpi', '1216'],
      ['Lazio', 'Udinese', '1217'], ['Juventus', 'Torino', '1216'],
      ['Napoli', 'Hellas Verona', '1216'], ['Inter Milan', 'Cagliari', '1215'],
    ],
    quarters: [['0118'], ['0113'], ['0120'], ['0119']], semis: [['0126', '0301'], ['0127', '0302']], final: ['0521'],
  },
  2016: {
    last16: [
      ['Inter Milan', 'Bologna', '0117'], ['Lazio', 'Genoa', '0118'],
      ['Roma', 'Sampdoria', '0119'], ['Sassuolo', 'Cesena', '0118'],
      ['Juventus', 'Atalanta', '0111'], ['AC Milan', 'Torino', '0112'],
      ['Napoli', 'Spezia', '0110'], ['Fiorentina', 'Chievo Verona', '0111'],
    ],
    quarters: [['0131'], ['0201'], ['0125'], ['0124']], semis: [['0301', '0404'], ['0228', '0405']], final: ['0517'],
  },
  2017: {
    last16: [
      ['Napoli', 'Udinese', '1219'], ['Atalanta', 'Sassuolo', '1220'],
      ['Juventus', 'Genoa', '1220'], ['Roma', 'Torino', '1220'],
      ['AC Milan', 'Hellas Verona', '1213'], ['Inter Milan', 'Pordenone', '1212'],
      ['Lazio', 'Cittadella', '1214'], ['Fiorentina', 'Sampdoria', '1213'],
    ],
    quarters: [['0102'], ['0103'], ['1227'], ['1226']], semis: [['0130', '0228'], ['0131', '0228']], final: ['0509'],
  },
  2018: {
    last16: [
      ['Inter Milan', 'Benevento', '0113'], ['Lazio', 'Novara', '0112'],
      ['Sampdoria', 'AC Milan', '0112'], ['Napoli', 'Sassuolo', '0113'],
      ['Torino', 'Fiorentina', '0113'], ['Roma', 'Virtus Entella', '0114'],
      ['Cagliari', 'Atalanta', '0114'], ['Bologna', 'Juventus', '0112'],
    ],
    quarters: [['0131'], ['0129'], ['0130'], ['0130']], semis: [['0226', '0424'], ['0227', '0425']], final: ['0515'],
  },
  2019: {
    last16: [
      ['Inter Milan', 'Cagliari', '0114'], ['Fiorentina', 'Atalanta', '0115'],
      ['Napoli', 'Perugia', '0114'], ['Lazio', 'Cremonese', '0114'],
      ['AC Milan', 'SPAL', '0115'], ['Torino', 'Genoa', '0109'],
      ['Juventus', 'Udinese', '0115'], ['Parma', 'Roma', '0116'],
    ],
    quarters: [['0129'], ['0121'], ['0128'], ['0122']], semis: [['0212', '0613'], ['0213', '0612']], final: ['0617'],
  },
  2020: {
    last16: [
      ['Napoli', 'Empoli', '0113'], ['Roma', 'Spezia', '0119'],
      ['Atalanta', 'Cagliari', '0114'], ['Lazio', 'Parma', '0121'],
      ['Fiorentina', 'Inter Milan', '0113'], ['AC Milan', 'Torino', '0112'],
      ['Juventus', 'Genoa', '0113'], ['Sassuolo', 'SPAL', '0114'],
    ],
    quarters: [['0128'], ['0127'], ['0126'], ['0127']], semis: [['0203', '0210'], ['0202', '0209']], final: ['0519'],
  },
  2021: {
    last16: [
      ['Atalanta', 'Venezia', '0112'], ['Napoli', 'Fiorentina', '0113'],
      ['Juventus', 'Sampdoria', '0118'], ['Sassuolo', 'Cagliari', '0119'],
      ['AC Milan', 'Genoa', '0113'], ['Lazio', 'Udinese', '0118'],
      ['Inter Milan', 'Empoli', '0119'], ['Roma', 'Lecce', '0120'],
    ],
    quarters: [['0210'], ['0210'], ['0209'], ['0208']], semis: [['0302', '0420'], ['0301', '0419']], final: ['0511'],
  },
  2022: {
    last16: [
      ['Roma', 'Genoa', '0112'], ['Napoli', 'Cremonese', '0117'],
      ['Fiorentina', 'Sampdoria', '0112'], ['AC Milan', 'Torino', '0111'],
      ['Juventus', 'Monza', '0119'], ['Lazio', 'Bologna', '0119'],
      ['Inter Milan', 'Parma', '0110'], ['Atalanta', 'Spezia', '0119'],
    ],
    quarters: [['0201'], ['0201'], ['0202'], ['0131']], semis: [['0405', '0427'], ['0404', '0426']], final: ['0524'],
  },
  2023: {
    last16: [
      ['Juventus', 'Salernitana', '0104'], ['Napoli', 'Frosinone', '1219'],
      ['Lazio', 'Genoa', '1205'], ['Roma', 'Cremonese', '0103'],
      ['Fiorentina', 'Parma', '1206'], ['Inter Milan', 'Bologna', '1220'],
      ['AC Milan', 'Cagliari', '0102'], ['Atalanta', 'Sassuolo', '0103'],
    ],
    quarters: [['0111'], ['0110'], ['0109'], ['0110']], semis: [['0402', '0423'], ['0403', '0424']], final: ['0515'],
  },
  2024: {
    last16: [
      ['Juventus', 'Cagliari', '1217'], ['Fiorentina', 'Empoli', '1204'],
      ['Atalanta', 'Cesena', '1218'], ['Bologna', 'Monza', '1203'],
      ['AC Milan', 'Sassuolo', '1203'], ['Roma', 'Sampdoria', '1218'],
      ['Inter Milan', 'Udinese', '1219'], ['Lazio', 'Napoli', '1205'],
    ],
    quarters: [['0226'], ['0204'], ['0205'], ['0225']], semis: [['0401', '0424'], ['0402', '0423']], final: ['0514'],
  },
  2025: {
    last16: [
      ['Bologna', 'Parma', '1204'], ['Lazio', 'AC Milan', '1204'],
      ['Atalanta', 'Genoa', '1203'], ['Juventus', 'Udinese', '1202'],
      ['Napoli', 'Cagliari', '1203'], ['Fiorentina', 'Como', '0127'],
      ['Inter Milan', 'Venezia', '1203'], ['Roma', 'Torino', '0113'],
    ],
    quarters: [['0211'], ['0205'], ['0210'], ['0204']], semis: [['0304', '0422'], ['0303', '0421']], final: ['0513'],
  },
};
