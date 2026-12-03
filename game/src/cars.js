export const CARS = [
 ["kestrel","pro","Kestrel GT","GT","gt","#e8402f","#ffd23f",1,1,1,1,1,0],
 ["wasp","apex","Wasp Formula","Formula","formula","#ffd23f","#1c2430",1.06,1.12,.94,.88,1.05,4200],
 ["mammoth","pro","Mammoth V8","Muscle","muscle","#3f7fbf","#eef4fb",1.04,.94,.92,1.18,1.1,2600],
 ["pico","club","Pico Hatch","Hatch","hatch","#37c978","#123524",.93,1.08,1.1,1.06,.95,1200],
 ["serpent","hyper","Serpent Proto","Proto","proto","#8b5cf6","#e9e2ff",1.03,1.04,1.05,.95,1.02,5600],
 ["nomad","club","Nomad Rally","Rally","rally","#f0782f","#fff3e0",.97,1.02,1.08,1.12,.98,1800],
 ["halcyon","hyper","Halcyon Hyper","Hyper","hyper","#e8edf4","#38b6c9",1.09,1.1,.98,.92,1.14,9000],
 ["baron","pro","Baron Classic","Classic","classic","#7a4a2b","#f4d58a",.95,.96,1.03,1.08,.92,3200],
 ["volt","hyper","Volt E-GT","Electric","electric","#38e1ff","#0d2b3d",1.02,1.14,1.01,.94,1.08,4800],
 ["sable","apex","Sable Drift","Drift","drift","#ff5470","#2b0d16",.98,1.03,.96,1.24,1.04,3000],
 ["longhaul","apex","Longhaul Endurance","Endurance","endurance","#2fbf8f","#e8fff5",1.01,.99,1.04,.97,1,3900],
 ["cinder","club","Cinder Buggy","Buggy","buggy","#ffb340","#3d2408",.94,1.06,1.06,1.14,.96,1500],
].map(([id,tier,name,cls,shape,color,accent,top,accel,grip,drift,nitro,price]) => ({id,tier,name,cls,shape,color,accent,top,accel,grip,drift,nitro,price}));
export const TIERS = [["club","CLUB",.94,.9,.92],["pro","PRO",1,1,1],["apex","APEX",1.05,1.1,1.08],["hyper","HYPER",1.09,1.18,1.14]]
 .map(([id,name,steer,burn,driftRec]) => ({ id, name, steer, burn, driftRec }));
export function tierById(id) { for (const t of TIERS) if (t.id === id) return t; return TIERS[1]; }
export function carById(id) { for (const car of CARS) if (car.id === id) return car; return CARS[0]; }
export const RIVAL_STYLES = Object.fromEntries([["blocker","BLK","Blocker","Covers the inside"],
 ["latebrake","LATE","Late-Braker","Brakes deep, runs wide"],["hunter","TOW","Tow Hunter","Hunts slipstreams"],
 ["clean","","Clean","Holds the line"]].map(([id, tag, name, desc]) => [id, { tag, name, desc }]));
export const RIVALS = [
 ["Mara Voss","serpent",.992,1.005,.82,"latebrake"],["Kenji Arai","wasp",.989,1.008,.64,"latebrake"],
 ["Lena Fischer","halcyon",.986,.998,.55,"clean"],["Diego Marín","mammoth",.983,.99,.88,"blocker"],
 ["Priya Nair","kestrel",.98,.995,.5,"clean"],["Tomas Hale","nomad",.977,.988,.71,"hunter"],
 ["Yuki Mori","pico",.974,1.002,.47,"latebrake"],["Oskar Lind","baron",.971,.985,.6,"clean"],
 ["Ines Duarte","volt",.968,.982,.76,"hunter"],["Felix Grant","sable",.965,.978,.92,"blocker"],
 ["Sana Iqbal","pico",.962,.975,.44,"clean"],["Ruth Adler","longhaul",.959,.98,.58,"clean"],
 ["Marco Bianchi","kestrel",.956,.972,.79,"hunter"],["Aiko Tanabe","cinder",.953,.969,.66,"hunter"],
 ["Jonas Weber","mammoth",.95,.966,.85,"blocker"],
].map(([name,car,pace,corner,aggression,style]) => ({ name, car, pace, corner, aggression, style }));
export const GRID_SIZE = 16; export const PLAYER_GRID_SLOT = 9;
export function buildGrid(playerCarId) { const grid = [], rivals = [...RIVALS];
 for (let slot = 1; slot <= GRID_SIZE; slot++) {
  if (slot === PLAYER_GRID_SLOT) grid.push({ isPlayer: true, name: "YOU", carId: playerCarId, slot });
  else { const rival = rivals.shift(); grid.push({ isPlayer: false, name: rival.name, carId: rival.car, slot, rival }); } }
 return grid; }
