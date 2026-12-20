'use strict';
// The original gallery has stable public URLs. Ship new studio templates
// with the editor's own photos manifest so the site and offline editor
// share a single versioned preview. Keep both names in one place.
const studioCards=new Set(['CS001']);
module.exports=id=>studioCards.has(id)?'editor/photos/card-'+id+'.webp':undefined;
