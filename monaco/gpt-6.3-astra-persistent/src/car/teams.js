// Original team identities. Array order is the race simulation's stable car id.
const teams = [
  ['STRATOS', '#17235a', '#ffe13a', '#e63927', 1,  [0,7],   [1,12]],
  ['CORSO',   '#ff820f', '#101c37', '#00dcea', 2,  [1,8],   [4,26]],
  ['NEREID',  '#009f9f', '#14172c', '#f1fcfd', 3,  [2,10],  [8,30]],
  ['VELOCE',  '#ef2918', '#fff3dc', '#eabf68', 0,  [3,6],   [27,52]],
  ['LYRA',    '#1835cc', '#f9fbff', '#68fff0', 4,  [4,11],  [6,92]],
  ['KAIRO',   '#edece6', '#c91437', '#101318', 1,  [5,15],  [23,72]],
  ['MONZALE', '#084a3f', '#cff53c', '#f0ba68', 4,  [9,16],  [32,65]],
  ['SHIN',    '#ffcd16', '#113781', '#75cfee', 2,  [12,18], [37,71]],
  ['SAKER',   '#dadce0', '#212935', '#ed5e10', 3,  [13,20], [9,77]],
  ['MIROIR',  '#db081e', '#550c23', '#f9f8ec', 0,  [14,19], [10,28]],
  ['CALDER',  '#a7de10', '#141622', '#eaeee4', 1,  [17,21], [45,90]]
];
export const GRID = teams.flatMap(([team,color,accent,trim,design,ids,numbers]) =>
  ids.map((id,index) => ({id, number:numbers[index], team, color, accent, trim, design, index}))
).sort((a,b) => a.id-b.id);

// Geometric body and wing trims for the shared chassis. These steer the nose
// radius, undercut, rollover intake section and outboard front-wing sweep.
export const AERO = {
  STRATOS:[-.82,.66,.91,-.56], CORSO:[.22,-.9,-.43,.87],
  NEREID:[.79,.45,-.84,.38], VELOCE:[0,0,0,0],
  LYRA:[-.3,-.41,.7,-.86], KAIRO:[-.72,.74,-.52,-.33],
  MONZALE:[-.57,.83,.92,.45], SHIN:[.76,-.84,.5,-.4],
  SAKER:[.68,.76,-.24,.68], MIROIR:[.53,-.54,.88,-.3],
  CALDER:[-.58,-.6,-.78,-.58],
};
