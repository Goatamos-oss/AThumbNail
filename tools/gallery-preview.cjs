'use strict';
// The original gallery has stable public URLs. Ship new studio templates
// with the editor's own photos manifest so the site and offline editor
// share a single versioned preview. Keep both names in one place.
const studioCards=new Set(["CS001","F009","CP003","SH021","PZ009","MT053","F031","T055","MT056","SH025","MP005","T109","F048","T089","J011","S047","T099","MP041","P038","W057","S031","F036","F061","P002","DO001","J008","SH005","T039","MW012","S010","F012","MT016","W033","P020","J016","P018","F004","CV001","S019","MP007","TB014","MT007","PZ008","MT004","MW007","WA003","J021","WU011","XN006","MP023"]);
module.exports=id=>studioCards.has(id)?'editor/photos/card-'+id+'.webp':undefined;
