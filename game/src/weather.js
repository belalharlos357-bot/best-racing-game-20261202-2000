export const WEATHERS = [
 ["day","Clear Day",1,150,"#3d7bd6","#7db3ec","#cfe7ff","rgba(207,231,255,0)","#fff3b0",1,0],
 ["dusk","Ember Dusk",.98,140,"#3a2a63","#b04a6e","#ffb36b","rgba(255,160,90,.1)","#ffd9a0",.92,1],
 ["night","Neon Night",.97,110,"#050914","#0d1b3d","#1d3468","rgba(10,18,44,.16)","#dfe9ff",.72,1],
 ["rain","Monsoon Rain",.82,105,"#2c3e55","#4d6580","#8fa9bd","rgba(140,165,185,.2)","#cfe0ee",.82,0],
 ["fog","Harbor Fog",.95,62,"#5d6b73","#93a3a8","#c9d4d2","rgba(201,212,210,.55)","#eef4f2",.85,1],
 ["snow","Alpine Snow",.72,95,"#7d94b8","#b9cbe4","#eef4fb","rgba(238,244,251,.28)","#ffffff",.95,0],
].map(([id,name,grip,drawSegments,skyTop,skyMid,skyLow,fog,sun,light,beam]) => ({ id, name, grip, drawSegments, skyTop, skyMid, skyLow, fog, sun, light, beam: beam || undefined }));
export function weatherById(id) { for (const w of WEATHERS) if (w.id === id) return w; return WEATHERS[0]; }
export function gripCornerFactor(grip) { return Math.pow(grip, .7); }
