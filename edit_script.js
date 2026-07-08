const fs = require('fs');

let code = fs.readFileSync('app/page.tsx', 'utf8');

// Add Storm zone and Power Cubes to initialization
let initRe = /(const particles:.*?\n)/;
code = code.replace(initRe, `$1    
    let stormRadius = MAP_SIZE;
    
    interface PowerCube { id: string; x: number; y: number; hp?: number; isBox: boolean; }
    const powerCubes: PowerCube[] = [];
    for(let i=0; i<30; i++) powerCubes.push({ id: 'box_'+i, x: Math.random() * MAP_SIZE, y: Math.random() * MAP_SIZE, hp: 100, isBox: true });
`);

// Add storm update logic in update()
let updateStart = /(const update = \(\) => {\n        if \(isGameOver\) return;\n)/;
code = code.replace(updateStart, `$1        
        stormRadius -= 0.3;
        if (stormRadius < 0) stormRadius = 0;
`);

// In alive bots loop, bots go toward middle if outside safe zone
let botTarget = /if \(\!bot\.targetX \|\| Math\.hypot\(bot\.targetX \- bot\.x, bot\.targetY\! \- bot\.y\) < 20\) {\n                 bot\.targetX = Math\.random\(\) \* MAP_SIZE; bot\.targetY = Math\.random\(\) \* MAP_SIZE;\n               }/;
code = code.replace(botTarget, `if (!bot.targetX || Math.hypot(bot.targetX - bot.x, bot.targetY! - bot.y) < 20) {
                 if (Math.hypot(bot.x - MAP_SIZE/2, bot.y - MAP_SIZE/2) > stormRadius - 200) {
                     bot.targetX = MAP_SIZE/2 + (Math.random()*200 - 100); bot.targetY = MAP_SIZE/2 + (Math.random()*200 - 100);
                 } else {
                     bot.targetX = Math.random() * MAP_SIZE; bot.targetY = Math.random() * MAP_SIZE;
                 }
               }`);

// Check if entities outside storm
let aliveEntitiesAfter = /(const aliveEntities = \[player, \.\.\.aliveBots\]\.filter\(e => e\.hp > 0\);\n)/;
code = code.replace(aliveEntitiesAfter, `$1        
        aliveEntities.forEach(e => {
           if (Math.hypot(e.x - MAP_SIZE/2, e.y - MAP_SIZE/2) > stormRadius) {
               if (Math.random() < 0.1) e.hp -= e.maxHp * 0.05;
           }
           
           for(let i = powerCubes.length-1; i >= 0; i--) {
              const c = powerCubes[i];
              if (!c.isBox && Math.hypot(e.x - c.x, e.y - c.y) < 40) {
                 e.level++;
                 const bScale = 1 + (e.level - 1) * 0.1;
                 const baseStats = getHeroStat(e.name);
                 e.maxHp = baseStats.hp * bScale; 
                 e.hp = Math.min(e.hp + 400, e.maxHp);
                 e.damage = baseStats.damage * bScale;
                 powerCubes.splice(i, 1);
              }
           }
        });
`);

// Projectile collisions with boxes!
let projHitEntities = /(aliveEntities\.forEach\(e => {\n.*?if \(p\.ownerId === e\.id\) return;\n.*?if \(Math\.hypot\(e\.x \- p\.x, e\.y \- p\.y\) < 30\) { \n.*?e\.hp \-\= p\.damage; \n.*?e\.hitFlash = 10;\n.*?hit = true; \n.*?spawnParticles\(p\.x, p\.y, p\.color, 5\);\n.*?}\n.*?}\);)/s;

let newProjHit = `aliveEntities.forEach(e => {
               if (p.ownerId === e.id) return;
               if (Math.hypot(e.x - p.x, e.y - p.y) < 30) { 
                  e.hp -= p.damage; 
                  e.hitFlash = 10;
                  hit = true; 
                  spawnParticles(p.x, p.y, p.color, 5);
                  if (e.hp <= 0) {
                     for(let j=0; j<Math.min(e.level, 5); j++) {
                        powerCubes.push({ id: 'drop_'+Math.random(), x: e.x + (Math.random()*40-20), y: e.y + (Math.random()*40-20), isBox: false });
                     }
                  }
               }
            });
            powerCubes.forEach(c => {
               if (c.isBox && Math.hypot(c.x - p.x, c.y - p.y) < 30) {
                  c.hp! -= p.damage;
                  hit = true;
                  spawnParticles(p.x, p.y, '#f59e0b', 5);
                  if (c.hp! <= 0) {
                     c.isBox = false;
                  }
               }
            });`;

code = code.replace(projHitEntities, newProjHit);


// In drawing, draw storm and power cubes!
// Just after bushes draw... wait, we need to draw storm first?
let drawBushesEnd = /(drawBush\(b\);\n        \}\);\n)/;

code = code.replace(drawBushesEnd, `$1
        powerCubes.forEach(c => {
           if (c.isBox) {
              ctx.fillStyle = '#f59e0b'; ctx.fillRect(c.x - 20, c.y - 20, 40, 40);
              ctx.strokeStyle = '#b45309'; ctx.lineWidth = 4; ctx.strokeRect(c.x - 20, c.y - 20, 40, 40);
              ctx.fillStyle = 'black'; ctx.fillRect(c.x - 20, c.y - 30, 40, 6);
              ctx.fillStyle = '#10b981'; ctx.fillRect(c.x - 20, c.y - 30, Math.max(0, 40 * (c.hp! / 100)), 6);
           } else {
              ctx.fillStyle = '#10b981'; ctx.fillRect(c.x - 10, c.y - 10, 20, 20);
              ctx.shadowColor = '#34d399'; ctx.shadowBlur = 10;
              ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(c.x - 10, c.y - 10, 20, 20);
              ctx.shadowBlur = 0;
           }
        });
`);

let drawEntitiesLoop = /(aliveEntities\.sort\(\(a,b\) => a\.y \- b\.y\)\.forEach\(e => {\n)/;
code = code.replace(drawEntitiesLoop, `$1            
            ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Arial'; ctx.textAlign = 'center';
            if (!e.isPlayer || e.level > 1) {
               ctx.fillText('Lv.' + e.level, e.x, e.y - 45);
            }
`);

let drawStorm = /(ctx\.restore\(\);\n        \n        if \(\!isGameOver\) { update\(\); animId = requestAnimationFrame\(draw\); }\n)/;

code = code.replace(drawStorm, `        ctx.fillStyle = 'rgba(239, 68, 68, 0.4)';
        ctx.beginPath();
        ctx.rect(0, 0, MAP_SIZE, MAP_SIZE);
        ctx.arc(MAP_SIZE/2, MAP_SIZE/2, Math.max(0, stormRadius), 0, Math.PI*2, true);
        ctx.fill();
        
$1`);

fs.writeFileSync('app/page.tsx', code);
console.log('Modified app/page.tsx');
