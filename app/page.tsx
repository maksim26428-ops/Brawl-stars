'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Coins, Zap, Star, Ticket, PackageOpen, Trophy, ShieldAlert, X, Gem, Lock, LogOut, Play, ArrowUpCircle, Crosshair, Target, CheckCircle2 } from 'lucide-react';
import confetti from 'canvas-confetti';

const COMMON_HEROES = ['Бокси бу', 'Шелли', 'Нита', 'Кольт', 'Булл', 'Джесси'];
const UNCOMMON_HEROES = ['Эль Примо', 'Барли', 'Поко', 'Роза', 'Рико'];
const EPIC_HEROES = ['Повелитель']; // Epic Overlord

// Using avatars for characters instead of emojis
const getHeroAvatar = (name: string) => `https://api.dicebear.com/9.x/bottts/svg?seed=${encodeURIComponent(name)}&backgroundColor=transparent`;

const PASS_TIERS = [
  { id: 1, xp: 50, reward: { type: 'coins', amount: 500 }, name: '500 Монет' },
  { id: 2, xp: 100, reward: { type: 'power', amount: 200 }, name: '200 Очков Силы' },
  { id: 3, xp: 200, reward: { type: 'diamonds', amount: 20 }, name: '20 Алмазов' },
  { id: 4, xp: 350, reward: { type: 'coins', amount: 1500 }, name: '1500 Монет' },
  { id: 5, xp: 500, reward: { type: 'hero', name: 'Повелитель', isEpic: true }, name: 'Повелитель (Эпик)' },
];

const BEST_PASS_TIERS: { id: number, req: number, reward: { type: string, amount?: number, name?: string }, name: string, isEpic?: boolean }[] = [
  { id: 101, req: 1, reward: { type: 'coins', amount: 1000 }, name: '1000 Монет' },
  { id: 102, req: 2, reward: { type: 'power', amount: 300 }, name: '300 Очков Силы' },
  { id: 103, req: 3, reward: { type: 'diamonds', amount: 30 }, name: '30 Алмазов' },
  { id: 104, req: 5, reward: { type: 'coins', amount: 2000 }, name: '2000 Монет' },
  { id: 105, req: 7, reward: { type: 'power', amount: 800 }, name: '800 Очков Силы' },
  { id: 106, req: 10, reward: { type: 'coins', amount: 3000 }, name: '3000 Монет' },
  { id: 107, req: 12, reward: { type: 'diamonds', amount: 100 }, name: '100 Алмазов' },
  { id: 108, req: 15, reward: { type: 'storm_box' }, name: 'ШТОРМ ЯЩИК', isEpic: true },
];

const generateQuests = () => [
  { id: 'q1', action: 'open_box', desc: 'Откройте 5 ящиков', target: 5, current: 0, xp: 50, completed: false, claimed: false },
  { id: 'q2', action: 'play_minigame', desc: 'Сыграйте 3 мини-игры', target: 3, current: 0, xp: 40, completed: false, claimed: false },
  { id: 'q3', action: 'upgrade_hero', desc: 'Прокачайте героя 2 раза', target: 2, current: 0, xp: 60, completed: false, claimed: false },
];

const getHeroStat = (name: string) => {
   const MAP: any = {
       'Шелли': { hp: 120, speed: 4, type: 'spread', range: 300, cd: 40, damage: 15, color: '#fca5a5' },
       'Нита': { hp: 130, speed: 3.5, type: 'normal', range: 400, cd: 45, damage: 25, color: '#ef4444' },
       'Кольт': { hp: 90, speed: 4, type: 'burst', range: 500, cd: 10, damage: 12, color: '#f87171' },
       'Булл': { hp: 160, speed: 3.8, type: 'spread', range: 250, cd: 50, damage: 20, color: '#991b1b' },
       'Эль Примо': { hp: 200, speed: 4.5, type: 'melee', range: 100, cd: 30, damage: 35, color: '#b91c1c' },
       'Барли': { hp: 100, speed: 3.2, type: 'normal', range: 350, cd: 50, damage: 30, color: '#ea580c' },
       'Роза': { hp: 180, speed: 4, type: 'melee', range: 120, cd: 25, damage: 20, color: '#16a34a' },
       'Повелитель': { hp: 250, speed: 5, type: 'spread', range: 500, cd: 20, damage: 25, color: '#9333ea' }
   };
   return MAP[name] || { hp: 100, speed: 3.5, type: 'normal', range: 400, cd: 40, damage: 20, color: '#3b82f6' };
};

const BattleRoyaleMinigame = ({ heroName, onGameEnd, heroesData }: { heroName: string, onGameEnd: (placement: number) => void, heroesData: { name: string, level: number }[] }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const touchState = useRef({ moveX: 0, moveY: 0, shooting: false });
  const [aliveCount, setAliveCount] = useState(10);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return; const ctx = canvas.getContext('2d'); if (!ctx) return;
    
    canvas.width = 800; canvas.height = 600;
    
    const MAP_SIZE = 2000;
    const pStats = getHeroStat(heroName);
    const keys = { w: false, a: false, s: false, d: false };
    const mouse = { x: 0, y: 0, down: false };
    
    const pData = heroesData.find(h => h.name === heroName) || { level: 1 };
    const pScale = 1 + (pData.level - 1) * 0.1;
    
    interface Entity { id: string; name: string; x: number; y: number; hp: number; maxHp: number; speed: number; type: string; range: number; cd: number; damage: number; color: string; cdTimer: number; isPlayer: boolean; targetX?: number; targetY?: number; level: number; inBush: boolean; walkFrame: number; aimAngle: number; hitFlash: number; }
    
    const player: Entity = { id: 'player', name: heroName, x: MAP_SIZE/2, y: MAP_SIZE/2, hp: pStats.hp * pScale, maxHp: pStats.hp * pScale, speed: pStats.speed, type: pStats.type, range: pStats.range, cd: pStats.cd, damage: pStats.damage * pScale, color: '#3b82f6', cdTimer: 0, isPlayer: true, level: pData.level, inBush: false, walkFrame: 0, aimAngle: 0, hitFlash: 0 };
    
    const avgLevel = heroesData.length > 0 ? heroesData.reduce((acc, h) => acc + h.level, 0) / heroesData.length : 1;
    const bots: Entity[] = [];
    const ALL_BOTS = ['Шелли', 'Нита', 'Кольт', 'Булл', 'Эль Примо', 'Барли', 'Поко', 'Роза', 'Рико'];
    for(let i=0; i<9; i++) {
        const bName = ALL_BOTS[Math.floor(Math.random()*ALL_BOTS.length)];
        const bStats = getHeroStat(bName);
        const bLevel = Math.max(1, Math.floor(avgLevel + (Math.random() * 4 - 1.5)));
        const bScale = 1 + (bLevel - 1) * 0.1;
        bots.push({ id: 'bot_'+i, name: bName, x: Math.random() * MAP_SIZE, y: Math.random() * MAP_SIZE, hp: bStats.hp * bScale, maxHp: bStats.hp * bScale, speed: bStats.speed, type: bStats.type, range: bStats.range, cd: bStats.cd, damage: bStats.damage * bScale, color: bStats.color, cdTimer: 0, isPlayer: false, level: bLevel, inBush: false, walkFrame: Math.random() * 100, aimAngle: Math.random() * Math.PI * 2, hitFlash: 0 });
    }
    
    interface Bush { x: number; y: number; r: number; }
    const bushes: Bush[] = [];
    for(let i=0; i<40; i++) bushes.push({ x: Math.random() * MAP_SIZE, y: Math.random() * MAP_SIZE, r: 60 + Math.random() * 60 });
    
    const projectiles: { x: number, y: number, vx: number, vy: number, damage: number, life: number, ownerId: string, color: string }[] = [];
    const particles: { x: number, y: number, vx: number, vy: number, life: number, maxLife: number, color: string, size: number }[] = [];
    
    let stormRadius = MAP_SIZE;
    let targetStormRadius = MAP_SIZE;
    let gradualShrinkTimer = 0;
    
    interface PowerCube { id: string; x: number; y: number; hp?: number; isBox: boolean; }
    const powerCubes: PowerCube[] = [];
    for(let i=0; i<30; i++) powerCubes.push({ id: 'box_'+i, x: Math.random() * MAP_SIZE, y: Math.random() * MAP_SIZE, hp: 100, isBox: true });
    
    const keydown = (e: KeyboardEvent) => { if (keys.hasOwnProperty(e.key.toLowerCase())) keys[e.key.toLowerCase() as keyof typeof keys] = true; };
    const keyup = (e: KeyboardEvent) => { if (keys.hasOwnProperty(e.key.toLowerCase())) keys[e.key.toLowerCase() as keyof typeof keys] = false; };
    const mousemove = (e: MouseEvent) => { const rect = canvas.getBoundingClientRect(); mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width); mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height); };
    const mousedown = () => mouse.down = true;
    const mouseup = () => mouse.down = false;
    
    window.addEventListener('keydown', keydown); window.addEventListener('keyup', keyup);
    canvas.addEventListener('mousemove', mousemove); canvas.addEventListener('mousedown', mousedown); window.addEventListener('mouseup', mouseup);
    
    let animId: number; let isGameOver = false;

    const spawnParticles = (x: number, y: number, color: string, count: number) => {
        for(let i=0; i<count; i++) {
            const a = Math.random() * Math.PI * 2; const s = Math.random() * 4 + 1;
            particles.push({ x, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s, life: 20 + Math.random()*20, maxLife: 40, color, size: Math.random()*4 + 2 });
        }
    };

    const fireProjectile = (ent: Entity, angle: number) => {
       const s = 12; const c = ent.color;
       ent.aimAngle = angle;
       if (ent.type === 'spread') {
          for(let i=-1; i<=1; i++) { const a = angle + i * 0.2; projectiles.push({ x: ent.x, y: ent.y, vx: Math.cos(a)*s, vy: Math.sin(a)*s, damage: ent.damage, life: ent.range/s, ownerId: ent.id, color: c }); }
       } else if (ent.type === 'melee') {
          projectiles.push({ x: ent.x, y: ent.y, vx: Math.cos(angle)*s, vy: Math.sin(angle)*s, damage: ent.damage, life: 10, ownerId: ent.id, color: c });
       } else {
          projectiles.push({ x: ent.x, y: ent.y, vx: Math.cos(angle)*s, vy: Math.sin(angle)*s, damage: ent.damage, life: ent.range/s, ownerId: ent.id, color: c });
       }
       ent.x -= Math.cos(angle) * 5; ent.y -= Math.sin(angle) * 5;
    };

    const isInsideBush = (x: number, y: number) => bushes.some(b => Math.hypot(b.x - x, b.y - y) < b.r);

    const update = () => {
        if (isGameOver) return;
        
        let dx = touchState.current.moveX; let dy = touchState.current.moveY;
        if (keys.w) dy -= 1; if (keys.s) dy += 1;
        if (keys.a) dx -= 1; if (keys.d) dx += 1;
        if (dx !== 0 || dy !== 0) {
            const mag = Math.hypot(dx, dy);
            player.x += (dx/mag) * player.speed; player.y += (dy/mag) * player.speed;
            player.walkFrame++;
        }
        player.x = Math.max(20, Math.min(MAP_SIZE-20, player.x)); player.y = Math.max(20, Math.min(MAP_SIZE-20, player.y));
        player.inBush = isInsideBush(player.x, player.y);
        
        if (player.hitFlash > 0) player.hitFlash--;
        
        const aliveBots = bots.filter(b => b.hp > 0);
        setAliveCount(aliveBots.length + (player.hp > 0 ? 1 : 0));

        if (player.cdTimer > 0) player.cdTimer--;
        if ((mouse.down || touchState.current.shooting) && player.cdTimer <= 0) {
           let targetAngle = 0;
           if (touchState.current.shooting) {
              let nearestEn: Entity | null = null; let minD = Infinity;
              for (const b of aliveBots) {
                 if (b.inBush && (!player.inBush || Math.hypot(b.x - player.x, b.y - player.y) > 150)) continue; 
                 const d = Math.hypot(b.x - player.x, b.y - player.y);
                 if (d < minD) { minD = d; nearestEn = b; }
              }
              if (nearestEn) {
                 targetAngle = Math.atan2(nearestEn.y - player.y, nearestEn.x - player.x);
              } else {
                 targetAngle = player.aimAngle;
              }
           } else {
              targetAngle = Math.atan2(mouse.y - canvas.height/2, mouse.x - canvas.width/2);
           }
           player.aimAngle = targetAngle;
           fireProjectile(player, targetAngle); player.cdTimer = player.cd;
        } else if (!touchState.current.shooting && !mouse.down) {
           player.aimAngle = Math.atan2(mouse.y - canvas.height/2, mouse.x - canvas.width/2);
        }
        
        const aliveEntities = [player, ...aliveBots].filter(e => e.hp > 0);
        
        const count = aliveEntities.length;
        if (count > 8) targetStormRadius = MAP_SIZE;
        else if (count > 6) targetStormRadius = MAP_SIZE * 0.8;
        else if (count > 4) targetStormRadius = MAP_SIZE * 0.6;
        else if (count > 2) targetStormRadius = MAP_SIZE * 0.4;
        else {
           gradualShrinkTimer += 1/60;
           if (gradualShrinkTimer > 5) {
               targetStormRadius -= 50;
               if (targetStormRadius < 0) targetStormRadius = 0;
               gradualShrinkTimer = 0;
           }
        }
        
        if (stormRadius > targetStormRadius + 1) {
            stormRadius -= 2;
        }
        if (stormRadius < 0) stormRadius = 0;
        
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
        
        aliveBots.forEach(bot => {
           bot.inBush = isInsideBush(bot.x, bot.y);
           if (bot.hitFlash > 0) bot.hitFlash--;
           if (bot.cdTimer > 0) bot.cdTimer--;
           let nearest: Entity | null = null; let minDist = Infinity;
           for (const e of aliveEntities) {
              if (e.id === bot.id) continue;
              if (e.inBush && (!bot.inBush || Math.hypot(e.x - bot.x, e.y - bot.y) > 150)) continue;
              const dist = Math.hypot(e.x - bot.x, e.y - bot.y);
              if (dist < minDist) { minDist = dist; nearest = e; }
           }
           
           if (nearest && minDist < bot.range + 100) {
              bot.aimAngle = Math.atan2(nearest.y - bot.y, nearest.x - bot.x);
              if (minDist < bot.range && bot.cdTimer <= 0 && (!nearest.inBush || bot.inBush)) {
                 fireProjectile(bot, bot.aimAngle); bot.cdTimer = bot.cd;
              }
              if (minDist > bot.range * 0.5) {
                 bot.x += Math.cos(bot.aimAngle) * bot.speed; bot.y += Math.sin(bot.aimAngle) * bot.speed;
                 bot.walkFrame++;
              } else if (minDist < bot.range * 0.3) {
                 bot.x -= Math.cos(bot.aimAngle) * bot.speed; bot.y -= Math.sin(bot.aimAngle) * bot.speed;
                 bot.walkFrame++;
              }
           } else {
              if (!bot.targetX || Math.hypot(bot.targetX - bot.x, bot.targetY! - bot.y) < 20) {
                 if (Math.hypot(bot.x - MAP_SIZE/2, bot.y - MAP_SIZE/2) > Math.max(0, stormRadius - 200)) {
                     bot.targetX = MAP_SIZE/2 + (Math.random()*200 - 100); bot.targetY = MAP_SIZE/2 + (Math.random()*200 - 100);
                 } else {
                     bot.targetX = Math.random() * MAP_SIZE; bot.targetY = Math.random() * MAP_SIZE;
                 }
              }
              bot.aimAngle = Math.atan2(bot.targetY! - bot.y, bot.targetX! - bot.x);
              bot.x += Math.cos(bot.aimAngle) * bot.speed * 0.8; bot.y += Math.sin(bot.aimAngle) * bot.speed * 0.8;
              bot.walkFrame += 0.5;
           }
           bot.x = Math.max(20, Math.min(MAP_SIZE-20, bot.x)); bot.y = Math.max(20, Math.min(MAP_SIZE-20, bot.y));
        });
        
        for (let i = projectiles.length - 1; i >= 0; i--) {
           const p = projectiles[i]; p.x += p.vx; p.y += p.vy; p.life--;
           if (p.life <= 0 || p.x < 0 || p.x > MAP_SIZE || p.y < 0 || p.y > MAP_SIZE) { projectiles.splice(i, 1); continue; }
           
           let hit = false;
           aliveEntities.forEach(e => {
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
           });
           if (hit) projectiles.splice(i, 1);
        }

        for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i]; pt.x += pt.vx; pt.y += pt.vy; pt.life--;
            if (pt.life <= 0) particles.splice(i, 1);
        }
        
        if (player.hp <= 0) { isGameOver = true; setTimeout(() => onGameEnd(aliveBots.length + 1), 1000); } 
        else if (aliveBots.length === 0) { isGameOver = true; setTimeout(() => onGameEnd(1), 1000); }
    };
    
    const draw = () => {
        ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.save(); 
        
        let camX = player.x - canvas.width/2; let camY = player.y - canvas.height/2;
        camX = Math.max(0, Math.min(MAP_SIZE - canvas.width, camX));
        camY = Math.max(0, Math.min(MAP_SIZE - canvas.height, camY));
        ctx.translate(-camX, -camY);
        
        ctx.beginPath();
        for (let x=0; x<=MAP_SIZE; x+=100) { ctx.moveTo(x, 0); ctx.lineTo(x, MAP_SIZE); }
        for (let y=0; y<=MAP_SIZE; y+=100) { ctx.moveTo(0, y); ctx.lineTo(MAP_SIZE, y); }
        ctx.strokeStyle = '#334155'; ctx.stroke();
        
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 10; ctx.strokeRect(0,0,MAP_SIZE,MAP_SIZE);
        
        const drawBush = (b: Bush) => {
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI*2);
            ctx.fillStyle = '#166534'; ctx.fill(); 
            ctx.strokeStyle = '#14532d'; ctx.lineWidth = 4;
            for(let a=0; a<Math.PI*2; a+=Math.PI/4) {
               ctx.beginPath(); ctx.moveTo(b.x + Math.cos(a)*b.r*0.3, b.y + Math.sin(a)*b.r*0.3);
               ctx.lineTo(b.x + Math.cos(a)*b.r*0.8, b.y + Math.sin(a)*b.r*0.8); ctx.stroke();
            }
        };

        bushes.forEach(b => drawBush(b));
        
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

        const drawEnt = (e: Entity) => {
           if (!e.isPlayer && e.inBush && !player.inBush) return;
           if (!e.isPlayer && e.inBush && player.inBush && Math.hypot(e.x - player.x, e.y - player.y) > 200) return;

           ctx.save();
           ctx.translate(e.x, e.y);
           const wobble = Math.sin(e.walkFrame * 0.3) * 5;
           
           ctx.rotate(e.aimAngle);
           
           ctx.fillStyle = '#fca5a5';
           ctx.beginPath(); ctx.arc(15, -15 + wobble, 8, 0, Math.PI*2); ctx.fill(); ctx.stroke();
           ctx.beginPath(); ctx.arc(15, 15 - wobble, 8, 0, Math.PI*2); ctx.fill(); ctx.stroke();
           
           ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color; 
           ctx.beginPath(); ctx.ellipse(0, 0, 20, 25, 0, 0, Math.PI*2); ctx.fill();
           ctx.lineWidth=4; ctx.strokeStyle='#0f172a'; ctx.stroke();
           
           ctx.rotate(-e.aimAngle); 
           
           ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-5, -5 + wobble, 3, 0, Math.PI*2); ctx.fill();
           ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(5, -5 + wobble, 3, 0, Math.PI*2); ctx.fill();

           ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 12px Arial'; ctx.textAlign = 'center';
           ctx.fillText(`Lv.${e.level}`, 0, 28 + wobble);

           ctx.fillStyle = '#fff'; ctx.font = 'bold 14px Arial';
           ctx.fillText(e.name, 0, -35 + wobble);
           
           const hpPct = Math.max(0, e.hp / e.maxHp);
           ctx.fillStyle = '#000'; ctx.fillRect(-20, -50 + wobble, 40, 8);
           ctx.fillStyle = e.isPlayer ? '#22c55e' : '#ef4444'; ctx.fillRect(-20, -50 + wobble, 40 * hpPct, 8);
           ctx.restore();
        };

        const toDraw = [...bots.filter(b => b.hp > 0)];
        if(player.hp > 0) toDraw.push(player);
        toDraw.sort((a,b) => a.y - b.y).forEach(e => {
            drawEnt(e);
            ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Arial'; ctx.textAlign = 'center';
            if (e.level > 1 || !e.isPlayer) {
               ctx.fillText('Lv.' + e.level, e.x, e.y - 45);
            }
        });
        
        projectiles.forEach(p => {
           ctx.beginPath(); ctx.arc(p.x, p.y, p.ownerId === 'player' ? 8 : 6, 0, Math.PI*2);
           ctx.fillStyle = p.color; ctx.fill();
        });

        particles.forEach(pt => {
           ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (pt.life / pt.maxLife), 0, Math.PI*2);
           ctx.fillStyle = pt.color; ctx.fill();
        });
        
        ctx.fillStyle = 'rgba(34, 197, 94, 0.4)';
        ctx.beginPath();
        ctx.rect(0, 0, MAP_SIZE, MAP_SIZE);
        ctx.arc(MAP_SIZE/2, MAP_SIZE/2, Math.max(0, stormRadius), 0, Math.PI*2, true);
        ctx.fill();
        
        ctx.restore();
        
        if (!isGameOver) { update(); animId = requestAnimationFrame(draw); }
        else {
           ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0,0,canvas.width,canvas.height);
           ctx.fillStyle = '#fff'; ctx.font = 'bold 48px Arial'; ctx.textAlign = 'center'; ctx.textBaseline='middle';
           ctx.fillText(player.hp > 0 ? "ПОБЕДА!" : "ПОРАЖЕНИЕ", canvas.width/2, canvas.height/2);
        }
    };
    animId = requestAnimationFrame(draw);
    
    return () => {
       cancelAnimationFrame(animId);
       window.removeEventListener('keydown', keydown); window.removeEventListener('keyup', keyup);
       window.removeEventListener('mouseup', mouseup);
       canvas.removeEventListener('mousemove', mousemove); canvas.removeEventListener('mousedown', mousedown);
    };
  }, [heroName, onGameEnd, heroesData]);

  return (
    <div className="relative w-full rounded-2xl overflow-hidden border-4 border-[#38bdf8] bg-[#0f172a] shadow-[0_0_20px_rgba(56,189,248,0.5)] mx-auto mt-4 select-none touch-none aspect-video max-h-[60vh]">
      <canvas ref={canvasRef} width={800} height={600} className="block w-full h-full cursor-crosshair object-cover" />
      <div className="absolute top-4 left-0 right-0 flex justify-center pointer-events-none">
         <div className="bg-black/60 px-6 py-2 rounded-full border-2 border-white/20 text-white font-black text-xl lg:text-2xl drop-shadow-md">
            Живых: <span className="text-red-400">{aliveCount}</span>
         </div>
      </div>
      <div className="absolute top-2 right-2 bg-black/50 text-white px-3 py-1 rounded-full text-xs font-mono border border-cyan-500 hidden md:block">WASD - Движение | МЫШЬ - Стрельба</div>
      
      {/* Mobile Joysticks */}
      <div 
         className="absolute bottom-4 left-4 w-24 h-24 bg-white/10 rounded-full border-2 border-white/30 md:hidden touch-none"
         onTouchStart={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const cx = rect.left + rect.width/2; const cy = rect.top + rect.height/2;
            const t = e.touches[0];
            let dx=t.clientX-cx; let dy=t.clientY-cy; const mag=Math.hypot(dx,dy);
            if(mag>0){ touchState.current.moveX = dx/mag; touchState.current.moveY = dy/mag; }
         }}
         onTouchMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const cx = rect.left + rect.width/2; const cy = rect.top + rect.height/2;
            const t = e.touches[0];
            let dx=t.clientX-cx; let dy=t.clientY-cy; const mag=Math.hypot(dx,dy);
            if(mag>0){ touchState.current.moveX = dx/mag; touchState.current.moveY = dy/mag; }
         }}
         onTouchEnd={() => { touchState.current.moveX=0; touchState.current.moveY=0; }}
      >
         <div className="absolute top-1/2 left-1/2 w-10 h-10 bg-white/50 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none shadow-lg"></div>
      </div>

      <button 
         className="absolute bottom-4 right-4 w-20 h-20 bg-red-500 hover:bg-red-400 rounded-full border-4 border-red-700 shadow-[0_6px_0_#7f1d1d] active:shadow-none active:translate-y-1 active:bg-red-600 md:hidden touch-none flex items-center justify-center font-black text-white text-lg uppercase"
         onPointerDown={() => touchState.current.shooting = true}
         onPointerUp={() => touchState.current.shooting = false}
         onPointerLeave={() => touchState.current.shooting = false}
      >
         ОГОНЬ!
      </button>
    </div>
  );
};

// Cost per level: index 0 is lvl 1 to 2, etc. (up to level 11 requires 10 upgrades)
// e.g. lvl 2: 20 coins + 20 power, lvl 3: 35 coins + 30 power
const UPGRADE_COST_COINS = [20, 35, 75, 140, 290, 480, 800, 1250, 1875, 2800];
const UPGRADE_COST_POWER = [20, 30, 50, 80, 130, 210, 340, 550, 890, 1440];

type Reward = {
  type: 'coins' | 'power' | 'hero' | 'pass' | 'passUnlock';
  amount?: number;
  name?: string;
  rarity?: string;
  isDuplicate?: boolean;
  isEpic?: boolean;
};

export default function Home() {
  const [userData, setUserData] = useState({
    coins: 100,
    powerPoints: 0,
    diamonds: 100,
    hasPowerPass: false,
    passXp: 0,
    bestPoints: 0,
    claimedTiers: [] as number[],
    claimedBestTiers: [] as number[],
    quests: generateQuests()
  });
  const [heroesData, setHeroesData] = useState<{name: string, level: number}[]>([]);
  const [isClient, setIsClient] = useState(false);

  const [isOpening, setIsOpening] = useState<'regular' | 'mega' | 'power' | 'storm' | null>(null);
  const [reward, setReward] = useState<Reward | null>(null);
  const [showMinigame, setShowMinigame] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [passTab, setPassTab] = useState<'quests' | 'track' | 'best'>('track');
  const [minigameScreen, setMinigameScreen] = useState<'select' | 'playing' | 'result'>('select');
  const [minigameHero, setMinigameHero] = useState<string>('Бокси бу');
  const [minigameResult, setMinigameResult] = useState<{placement: number, rewardDesc: string, isFirst?: boolean, boxToOpen?: 'regular' | 'mega' | 'power'} | null>(null);

  useEffect(() => {
    const savedUser = localStorage.getItem('brawl_userData');
    const savedHeroes = localStorage.getItem('brawl_heroesData');
    if (savedUser) {
      const parsedUser = JSON.parse(savedUser);
      setUserData({
        ...parsedUser,
        passXp: parsedUser.passXp || 0,
        bestPoints: parsedUser.bestPoints || 0,
        claimedTiers: parsedUser.claimedTiers || [],
        claimedBestTiers: parsedUser.claimedBestTiers || [],
        quests: parsedUser.quests || generateQuests()
      });
    }
    
    if (savedHeroes) {
       const parsedHeroes = JSON.parse(savedHeroes);
       if (parsedHeroes.length > 0) setHeroesData(parsedHeroes);
       else setHeroesData([{ name: 'Бокси бу', level: 1 }]);
    } else {
       setHeroesData([{ name: 'Бокси бу', level: 1 }]);
    }

    setTimeout(() => setIsClient(true), 0);
  }, []);

  useEffect(() => {
    if (isClient) {
      localStorage.setItem('brawl_userData', JSON.stringify(userData));
      localStorage.setItem('brawl_heroesData', JSON.stringify(heroesData));
    }
  }, [userData, heroesData, isClient]);

  const handleMinigameEnd = (placement: number) => {
    let desc = "";
    let first = false;
    let bToOpen: 'regular' | 'mega' | 'power' | undefined;
    setUserData(prev => {
      let nc = prev.coins, np = prev.powerPoints, nd = prev.diamonds, nbp = prev.bestPoints;
      if (placement === 1) {
         nbp += 1;
         const boxes: ('regular'|'mega'|'power')[] = ['regular', 'mega', 'power'];
         bToOpen = boxes[Math.floor(Math.random()*boxes.length)];
         const boxNames = { regular: 'ОБЫЧНЫЙ ЯЩИК', mega: 'МЕГАЯЩИК', power: 'СИЛАЯЩИК' };
         desc = `${boxNames[bToOpen]} + 1 ЛУЧШЕЕ ОЧКО`;
         first = true;
      } else if (placement === 2) {
         const val = Math.floor(Math.random()*201)+50; nc+=val; desc=`+${val} Монет`;
      } else if (placement === 3) {
         const val = Math.floor(Math.random()*26)+25; np+=val; desc=`+${val} Очков Силы`;
      } else if (placement === 4 || placement === 5) {
         const val = Math.floor(Math.random()*31)+20; nc+=val; desc=`+${val} Монет`;
      } else {
         if(nc >= 20) { nc-=20; desc=`-20 Монет`; }
         else { nd = Math.max(0, nd-5); desc=`-5 Алмазов`; }
      }
      return { ...prev, coins: nc, powerPoints: np, diamonds: nd, bestPoints: nbp };
    });
    setMinigameResult({ placement, rewardDesc: desc, isFirst: first, boxToOpen: bToOpen });
    setMinigameScreen('result');
    progressQuest('play_minigame');
  };

  const closeMinigame = () => {
    setShowMinigame(false);
    setTimeout(() => setMinigameScreen('select'), 300);
  };

  const progressQuest = (action: string, amount: number = 1) => {
    setUserData(prev => {
      let updated = false;
      const newQuests = prev.quests.map(q => {
        if (q.action === action && !q.completed) {
          updated = true;
          const current = Math.min(q.target, q.current + amount);
          return { ...q, current, completed: current >= q.target };
        }
        return q;
      });
      return updated ? { ...prev, quests: newQuests } : prev;
    });
  };

  const claimQuest = (id: string, amountXp: number) => {
    setUserData(prev => {
      const q = prev.quests.find(x => x.id === id);
      if (!q || !q.completed || q.claimed) return prev;
      
      const newXp = prev.passXp + amountXp;
      
      const templates = [
        { action: 'open_box', desc: 'Откройте ящики', targets: [3, 5, 10], xps: [30, 50, 100] },
        { action: 'play_minigame', desc: 'Сыграйте мини-игры', targets: [2, 5], xps: [30, 70] },
        { action: 'upgrade_hero', desc: 'Прокачайте героев', targets: [1, 3], xps: [40, 100] }
      ];
      const type = templates[Math.floor(Math.random() * templates.length)];
      const tIdx = Math.floor(Math.random() * type.targets.length);
      
      const replacementInfo = {
        id: Math.random().toString(36).substring(7),
        action: type.action,
        desc: type.desc + ` (${type.targets[tIdx]})`,
        target: type.targets[tIdx],
        current: 0,
        xp: type.xps[tIdx],
        completed: false,
        claimed: false
      };

      return {
        ...prev,
        passXp: newXp,
        quests: [...prev.quests.filter(x => x.id !== id), replacementInfo]
      };
    });
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 }, colors: ['#34d399', '#ffffff'] });
  };

  const openBox = (type: 'regular' | 'mega' | 'power' | 'storm', free: boolean = false) => {
    if (isOpening || reward) return;
    
    const cost = type === 'regular' ? 10 : type === 'mega' ? 50 : 30;
    if (!free && type !== 'storm' && userData.diamonds < cost) {
      alert("Недостаточно алмазов!");
      return;
    }

    setIsOpening(type);
    progressQuest('open_box');
    if (!free && type !== 'storm') {
      setUserData(prev => ({ ...prev, diamonds: prev.diamonds - cost }));
    }

    setTimeout(() => {
      let result: Reward;
      const roll = Math.random() * 100;

      if (type === 'regular') {
        if (roll < 95) {
          result = { type: 'coins', amount: Math.floor(Math.random() * 901) + 100 };
        } else {
          result = { type: 'hero', rarity: 'Обычный герой', name: COMMON_HEROES[Math.floor(Math.random() * COMMON_HEROES.length)] };
        }
      } else if (type === 'mega') {
        if (roll < 50) {
          result = { type: 'coins', amount: Math.floor(Math.random() * 2251) + 250 };
        } else if (roll < 90) { 
          result = { type: 'power', amount: Math.floor(Math.random() * 51) + 50 };
        } else if (roll < 99) { 
          result = { type: 'hero', rarity: 'Обычный герой', name: COMMON_HEROES[Math.floor(Math.random() * COMMON_HEROES.length)] };
        } else { 
          result = { type: 'hero', rarity: 'Необычный герой', name: UNCOMMON_HEROES[Math.floor(Math.random() * UNCOMMON_HEROES.length)] };
        }
      } else if (type === 'storm') {
        if (roll < 49) {
          result = { type: 'coins', amount: Math.floor(Math.random() * 3001) + 2000 };
        } else if (roll < 98) {
          result = { type: 'power', amount: Math.floor(Math.random() * 701) + 300 };
        } else {
          result = { type: 'hero', rarity: 'Эпический герой', name: 'Повелитель', isEpic: true };
        }
      } else { 
        if (roll < 99) {
          result = { type: 'power', amount: Math.floor(Math.random() * 301) + 100 };
        } else {
          result = { type: 'passUnlock', name: 'Силовой Пасс (Разблокирован)' };
        }
      }

      setUserData(prev => {
        let newCoins = prev.coins;
        let newPower = prev.powerPoints;
        let newPassXp = prev.passXp;
        let newPass = prev.hasPowerPass;
        
        if (result.type === 'coins') newCoins += (result.amount || 0);
        if (result.type === 'power') newPower += (result.amount || 0);
        
        if (result.type === 'hero' && result.name) {
          const hasHero = heroesData.find(h => h.name === result.name);
          if (hasHero) {
            result.isDuplicate = true;
            const compensation = result.rarity === 'Обычный герой' ? 100 : (result.isEpic ? 1000 : 300);
            result.amount = compensation;
            newCoins += compensation;
          } else {
            setHeroesData(h => [...h, { name: result.name!, level: 1 }]);
          }
        }
        if (result.type === 'passUnlock') {
          if (newPass) {
            result.isDuplicate = true;
            result.amount = 500;
            newCoins += 500;
          } else {
            newPass = true;
          }
        }

        return { ...prev, coins: newCoins, powerPoints: newPower, hasPowerPass: newPass };
      });
      
      setReward(result);
      setIsOpening(null);
    }, 1200);
  };

  const upgradeHero = (heroName: string, currentLevel: number) => {
    if (currentLevel >= 11) return;
    const costCoins = UPGRADE_COST_COINS[currentLevel - 1];
    const costPower = UPGRADE_COST_POWER[currentLevel - 1];

    if (userData.coins >= costCoins && userData.powerPoints >= costPower) {
      setUserData(prev => ({
        ...prev,
        coins: prev.coins - costCoins,
        powerPoints: prev.powerPoints - costPower
      }));
      setHeroesData(prev => 
        prev.map(h => h.name === heroName ? { ...h, level: h.level + 1 } : h)
      );
      confetti({ particleCount: 50, spread: 50, colors: ['#ffca28', '#ec407a'] });
    } else {
      alert("Недостаточно монет или очков силы для прокачки!");
    }
  };

  const shakeAnimation = {
    open: {
      rotate: [0, -10, 10, -10, 10, -5, 5, 0],
      scale: [1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1],
      transition: { duration: 1.2 }
    },
    idle: { rotate: 0, scale: 1 }
  };

  if (!isClient) return null;

  const coins = userData?.coins || 0;
  const powerPoints = userData?.powerPoints || 0;
  const diamonds = userData?.diamonds || 0;
  const hasPowerPass = userData?.hasPowerPass || false;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0ea5e9] to-[#1e3a8a] text-white font-black overflow-hidden flex flex-col items-center">
      
      {/* Header / Stats */}
      <header className="w-full max-w-7xl bg-[#1e40af] p-3 md:p-4 min-h-[80px] sticky top-0 z-20 flex flex-wrap gap-4 items-center justify-between border-b-[6px] border-black shadow-[0_4px_0_rgba(0,0,0,0.5)]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-900/80 px-4 sm:px-6 py-2 rounded-full border-[3px] border-[#0ea5e9] shadow-[0_4px_0_#0284c7] min-w-[90px] relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1/2 bg-white/10"></div>
            <Gem className="text-[#38bdf8] w-6 h-6 drop-shadow-md" />
            <span className="font-black text-[#38bdf8] text-lg drop-shadow-md">{diamonds}</span>
          </div>
          <div className="flex items-center gap-2 bg-slate-900/80 px-4 sm:px-6 py-2 rounded-full border-[3px] border-[#fbbf24] shadow-[0_4px_0_#d97706] min-w-[90px] relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1/2 bg-white/10"></div>
            <Coins className="text-[#fde047] w-6 h-6 drop-shadow-md" />
            <span className="font-black text-[#fde047] text-lg drop-shadow-md">{coins}</span>
          </div>
          <div className="flex items-center gap-2 bg-slate-900/80 px-4 sm:px-6 py-2 rounded-full border-[3px] border-[#f43f5e] shadow-[0_4px_0_#be123c] min-w-[90px] relative overflow-hidden">
             <div className="absolute inset-x-0 top-0 h-1/2 bg-white/10"></div>
             <Zap className="text-[#fb7185] w-6 h-6 drop-shadow-md" />
             <span className="font-black text-[#fb7185] text-lg drop-shadow-md">{powerPoints}</span>
          </div>
          {hasPowerPass && (
            <div className="flex items-center gap-2 bg-emerald-900 px-4 py-2 rounded-full border-[3px] border-emerald-400 shadow-[0_4px_0_#047857] relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1/2 bg-white/10"></div>
              <Ticket className="text-emerald-300 w-5 h-5 drop-shadow-md" />
              <span className="font-black text-emerald-300 uppercase text-[10px] md:text-xs tracking-wider drop-shadow-md">Пасс Взломщика</span>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-3 flex-wrap justify-end pl-2 border-l-4 border-black/20">
           {!hasPowerPass ? (
              <button className="bg-slate-800 px-4 py-2 rounded-xl text-sm border-4 border-black shadow-[0_4px_0_#000] opacity-70 cursor-not-allowed flex items-center gap-2 uppercase tracking-wide" title="Выпадет из Силоящика!">
                 <Lock className="w-4 h-4 text-slate-400" /> Силовой Пасс
              </button>
           ) : (
              <button onClick={() => { setPassTab('track'); setShowPass(true); }} className="bg-fuchsia-600 hover:bg-fuchsia-500 px-5 py-2 rounded-xl text-sm border-4 border-black shadow-[0_4px_0_#000] active:translate-y-1 active:shadow-none transition-all flex items-center gap-2 uppercase tracking-wider">
                 <Target className="w-5 h-5 fill-white text-black" /> Силовой Пасс
              </button>
           )}
           <button onClick={() => { setPassTab('best'); setShowPass(true); }} className="bg-amber-400 hover:bg-amber-300 px-5 py-2 rounded-xl text-sm border-4 border-black shadow-[0_4px_0_#000] active:translate-y-1 active:shadow-none transition-all flex items-center gap-2 uppercase tracking-wider text-black font-black">
              <Trophy className="w-5 h-5 text-black fill-black" /> Лучший Пасс
           </button>
           <button onClick={() => setShowMinigame(true)} className="bg-emerald-500 hover:bg-emerald-400 px-5 py-2 rounded-xl text-sm border-4 border-black shadow-[0_4px_0_#000] active:translate-y-1 active:shadow-none transition-all flex items-center gap-2 uppercase tracking-wider">
            <Play className="w-5 h-5 fill-white" /> Миниигра
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl px-4 py-8 flex flex-col gap-10 justify-start items-center overflow-y-auto">
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full mt-2">
          
          <motion.button
            variants={shakeAnimation}
            animate={isOpening === 'regular' ? 'open' : 'idle'}
            onClick={() => openBox('regular')}
            disabled={isOpening !== null || reward !== null}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            className={`relative flex flex-col items-center justify-center p-6 h-[400px] rounded-3xl bg-blue-500 hover:bg-blue-400 shadow-[0_12px_0_#1e3a8a] border-[5px] border-black transition-all overflow-hidden ${(isOpening !== null && isOpening !== 'regular') ? 'opacity-50 grayscale' : ''} outline-none cursor-pointer`}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent pointer-events-none"></div>
            <div className="absolute top-4 right-4 bg-slate-900/80 px-4 py-1.5 rounded-full flex items-center gap-2 border-[3px] border-black shadow-[0_3px_0_#000]">
              <Gem className="w-5 h-5 text-[#38bdf8]" /> <span className="text-xl">10</span>
            </div>
            <div className="w-[140px] h-[140px] bg-[#fbbf24] rounded-full mb-6 flex items-center justify-center border-[5px] border-black shadow-[inset_0_-8px_0_rgba(0,0,0,0.2)]">
              <PackageOpen className="w-20 h-20 text-white drop-shadow-md" />
            </div>
            <h2 className="text-2xl font-black uppercase text-white drop-shadow-[0_3px_0_#000] mb-4 tracking-widest text-stroke-2">Обычный Ящик</h2>
            <div className="bg-slate-900 p-4 rounded-2xl text-[13px] font-sans font-bold leading-relaxed text-left w-full border-[3px] border-black shadow-[inset_0_2px_0_rgba(255,255,255,0.1)] text-slate-300">
              <span className="flex items-center gap-2 mb-1"><div className="w-2 h-2 rounded-full bg-yellow-400"></div>Монеты: <span className="text-yellow-400">95%</span></span>
              <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-blue-400"></div>Герой: <span className="text-blue-400">5%</span> (Обычный)</span>
            </div>
          </motion.button>

          <motion.button
            variants={shakeAnimation}
            animate={isOpening === 'mega' ? 'open' : 'idle'}
            onClick={() => openBox('mega')}
            disabled={isOpening !== null || reward !== null}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            className={`relative flex flex-col items-center justify-center p-6 h-[400px] rounded-3xl bg-[#ef4444] hover:bg-[#f87171] shadow-[0_12px_0_#7f1d1d] border-[5px] border-black transition-all overflow-hidden ${(isOpening !== null && isOpening !== 'mega') ? 'opacity-50 grayscale' : ''} outline-none cursor-pointer`}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent pointer-events-none"></div>
            <div className="absolute -top-[16px] bg-[#22c55e] px-[18px] py-[6px] rounded-xl border-[4px] border-black text-[18px] shadow-[0_4px_0_#000] rotate-2 tracking-wider z-10 text-white font-black">ВЫГОДНО!</div>
            <div className="absolute top-4 right-4 bg-slate-900/80 px-4 py-1.5 rounded-full flex items-center gap-2 border-[3px] border-black shadow-[0_3px_0_#000]">
              <Gem className="w-5 h-5 text-[#38bdf8]" /> <span className="text-xl">50</span>
            </div>
            <div className="w-[140px] h-[140px] bg-[#a855f7] rounded-full mb-6 flex items-center justify-center border-[5px] border-black shadow-[inset_0_-8px_0_rgba(0,0,0,0.2)] relative">
              <PackageOpen className="w-20 h-20 text-yellow-300 drop-shadow-[0_0_15px_rgba(253,224,71,0.5)]" />
              <Star className="w-10 h-10 text-white absolute -top-3 -right-3 fill-yellow-400 drop-shadow-md" />
            </div>
            <h2 className="text-2xl font-black uppercase text-white drop-shadow-[0_3px_0_#000] mb-4 tracking-widest text-stroke-2">Мегаящик</h2>
            <div className="bg-slate-900 p-4 rounded-2xl text-[13px] font-sans font-bold leading-relaxed text-left w-full border-[3px] border-black shadow-[inset_0_2px_0_rgba(255,255,255,0.1)] text-slate-300">
              <span className="flex items-center gap-2 mb-1"><div className="w-2 h-2 rounded-full bg-yellow-400"></div>Монеты: <span className="text-yellow-400">50%</span></span>
              <span className="flex items-center gap-2 mb-1"><div className="w-2 h-2 rounded-full bg-pink-400"></div>Силa: <span className="text-pink-400">40%</span></span>
              <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-orange-400"></div>Герой: <span className="text-orange-400">10%</span> (9% Об/ 1% Ред)</span>
            </div>
          </motion.button>

          <motion.button
            variants={shakeAnimation}
            animate={isOpening === 'power' ? 'open' : 'idle'}
            onClick={() => openBox('power')}
            disabled={isOpening !== null || reward !== null}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            className={`relative flex flex-col items-center justify-center p-6 h-[400px] rounded-3xl bg-[#a855f7] hover:bg-[#c084fc] shadow-[0_12px_0_#581c87] border-[5px] border-black transition-all overflow-hidden ${(isOpening !== null && isOpening !== 'power') ? 'opacity-50 grayscale' : ''} outline-none cursor-pointer`}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent pointer-events-none"></div>
            <div className="absolute top-4 right-4 bg-slate-900/80 px-4 py-1.5 rounded-full flex items-center gap-2 border-[3px] border-black shadow-[0_3px_0_#000]">
              <Gem className="w-5 h-5 text-[#38bdf8]" /> <span className="text-xl">30</span>
            </div>
            <div className="w-[140px] h-[140px] bg-[#14b8a6] rounded-full mb-6 flex items-center justify-center border-[5px] border-black shadow-[inset_0_-8px_0_rgba(0,0,0,0.2)]">
              <ShieldAlert className="w-20 h-20 text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]" />
            </div>
            <h2 className="text-2xl font-black uppercase text-white drop-shadow-[0_3px_0_#000] mb-4 tracking-widest text-stroke-2">Силаящик</h2>
            <div className="bg-slate-900 p-4 rounded-2xl text-[13px] font-sans font-bold leading-relaxed text-left w-full border-[3px] border-black shadow-[inset_0_2px_0_rgba(255,255,255,0.1)] text-slate-300">
              <span className="flex items-center gap-2 mb-1"><div className="w-2 h-2 rounded-full bg-pink-400"></div>Очки силы: <span className="text-pink-400">99%</span> (100-400)</span>
              <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-yellow-400"></div>PАСС: <span className="text-yellow-400">1%</span></span>
            </div>
          </motion.button>
        </div>
        
        {/* Inventory preview */}
        <div className="bg-slate-900 rounded-[32px] p-6 sm:p-10 border-[5px] border-black shadow-[0_15px_0_rgba(0,0,0,0.5)] mt-6 w-full relative">
          <h3 className="text-white uppercase text-base font-black tracking-widest mb-6 drop-shadow-[2px_2px_0_#000] flex items-center gap-3">
            <Trophy className="text-yellow-400" /> Ваши герои {heroesData?.length ? `(${heroesData.length}/${COMMON_HEROES.length + UNCOMMON_HEROES.length + EPIC_HEROES.length})` : ''}
          </h3>
          {(!heroesData || heroesData.length === 0) ? (
            <p className="text-white/60 text-center py-8 font-sans font-bold bg-black/20 rounded-xl">Вы пока не открыли героев</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {heroesData.map((hero, i) => {
                const lvl = hero.level || 1;
                const canUpgradeTo = lvl < 11 ? lvl : null;
                const costC = canUpgradeTo ? UPGRADE_COST_COINS[lvl - 1] : 0;
                const costP = canUpgradeTo ? UPGRADE_COST_POWER[lvl - 1] : 0;
                const canAfford = canUpgradeTo && coins >= costC && powerPoints >= costP;

                return (
                  <div key={i} className="group relative bg-[#0f172a] rounded-xl border-[4px] border-[#38bdf8] shadow-[0_6px_0_#0284c7] flex flex-col items-center overflow-hidden transition-all hover:-translate-y-1 hover:shadow-[0_10px_20px_rgba(56,189,248,0.3)]">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.2)_0%,transparent_70%)] pointer-events-none" />
                    <div className="bg-gradient-to-b from-blue-950 to-slate-900 w-full py-8 text-center flex justify-center drop-shadow-[0_0_15px_rgba(0,0,0,0.8)] filter group-hover:scale-110 transition-transform relative">
                      <img src={getHeroAvatar(hero.name)} alt={hero.name} className="w-24 h-24 drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)]" crossOrigin="anonymous"/>
                    </div>
                    <div className="w-full bg-blue-950 p-2 text-center text-sm border-t-4 border-[#38bdf8] font-black tracking-wide z-10 relative">
                      {hero.name} <span className="text-yellow-400 block text-xs opacity-80 uppercase mt-1">Уровень {lvl}</span>
                    </div>
                    {canUpgradeTo ? (
                      <button 
                         onClick={() => upgradeHero(hero.name, lvl)}
                         disabled={!canAfford}
                         className={`w-full py-2 flex flex-col items-center justify-center border-t-4 border-black/30 transition-colors z-10 relative ${canAfford ? 'bg-emerald-500 hover:bg-emerald-400 cursor-pointer text-white' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}`}
                      >
                        <div className="flex gap-2 text-xs items-center uppercase tracking-wider">
                          <span className="flex items-center gap-1"><ArrowUpCircle className="w-3 h-3"/>Апгрейд</span>
                        </div>
                        <div className="flex gap-2 text-[10px] items-center mt-1 font-sans font-bold">
                           <span className={coins >= costC ? 'text-yellow-300' : 'text-red-500'}>{costC} <Coins className="w-3 h-3 inline"/></span>
                           <span className={powerPoints >= costP ? 'text-pink-300' : 'text-red-500'}>{costP} <Zap className="w-3 h-3 inline"/></span>
                        </div>
                      </button>
                    ) : (
                      <div className="w-full py-2 bg-yellow-500 text-black text-center text-xs uppercase font-bold border-t-4 border-black/30 z-10 relative">
                        Максимум
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

      </main>

      {/* Reward Modal */}
      <AnimatePresence>
        {reward && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.8, opacity: 0, y: 20 }}
              transition={{ type: "spring", bounce: 0.5 }}
              className="bg-slate-800 rounded-3xl border-2 border-slate-600 shadow-2xl p-8 max-w-sm w-full relative flex flex-col items-center text-center"
            >
              <button 
                onClick={() => setReward(null)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white bg-slate-700 hover:bg-slate-600 p-2 rounded-full transition-colors z-20"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="mb-6 mt-4">
                {reward.type === 'coins' && (
                  <div className="relative">
                    <motion.div animate={{ rotate: 360 }} transition={{ duration: 10, repeat: Infinity, ease: "linear" }} className="absolute inset-0 bg-yellow-500/20 blur-xl rounded-full" />
                    <Coins className="w-24 h-24 text-yellow-400 drop-shadow-xl relative z-10" />
                  </div>
                )}
                {reward.type === 'power' && (
                   <div className="relative">
                   <motion.div animate={{ rotate: -360 }} transition={{ duration: 10, repeat: Infinity, ease: "linear" }} className="absolute inset-0 bg-pink-500/20 blur-xl rounded-full" />
                   <Zap className="w-24 h-24 text-pink-400 drop-shadow-xl relative z-10" />
                 </div>
                )}
                {reward.type === 'hero' && (
                   <div className="relative">
                   <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }} className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full" />
                   <div className="text-8xl drop-shadow-xl relative z-10 flex justify-center">
                     <img src={getHeroAvatar(reward.name || '')} alt={reward.name} className="w-32 h-32 object-contain" crossOrigin="anonymous"/>
                   </div>
                 </div>
                )}
                {reward.type === 'passUnlock' && (
                   <div className="relative">
                   <motion.div animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} className="absolute inset-0 bg-emerald-500/20 blur-xl rounded-full" />
                   <Ticket className="w-24 h-24 text-emerald-400 drop-shadow-xl relative z-10" />
                 </div>
                )}
              </div>

              <h3 className="text-2xl font-black uppercase tracking-wide mb-2 text-white">
                {reward.type === 'coins' && 'Монеты!'}
                {reward.type === 'power' && 'Очки Силы!'}
                {reward.type === 'hero' && (reward.isDuplicate ? 'Дубликат Героя' : 'Новый Герой!')}
                {reward.type === 'passUnlock' && (reward.isDuplicate ? 'Дубликат Пасса' : 'РАЗБЛОКИРОВАНО!')}
              </h3>

              <div className="text-slate-300 mb-8 min-h-[3rem] flex flex-col items-center justify-center">
                {reward.type === 'coins' && <p className="text-3xl font-bold text-yellow-400">+{reward.amount}</p>}
                {reward.type === 'power' && <p className="text-3xl font-bold text-pink-400">+{reward.amount}</p>}
                {reward.type === 'hero' && (
                  <>
                    <p className="text-md font-bold text-blue-300 mb-1">{reward.name} <span className="opacity-75 text-sm">({reward.rarity})</span></p>
                    {reward.isDuplicate && <p className="text-yellow-400 text-sm mt-2 font-bold bg-yellow-400/20 px-3 py-1 rounded-full">Компенсация: +{reward.amount} монет</p>}
                  </>
                )}
                {reward.type === 'passUnlock' && (
                   <>
                    <p className="text-xl font-bold text-emerald-300">{reward.name}</p>
                    {reward.isDuplicate && <p className="text-yellow-400 text-sm mt-2 font-bold bg-yellow-400/20 px-3 py-1 rounded-full">Компенсация: +{reward.amount} монет</p>}
                 </>
                )}
              </div>

              <button 
                onClick={() => setReward(null)}
                className="w-full bg-blue-500 hover:bg-blue-600 text-white font-bold py-4 rounded-2xl transition-colors shadow-[0_4px_0_theme(colors.blue.700)] active:shadow-none active:translate-y-1 uppercase tracking-wider relative z-20"
              >
                Отлично
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minigame Modal */}
      <AnimatePresence>
        {showMinigame && (
           <motion.div
           initial={{ opacity: 0 }}
           animate={{ opacity: 1 }}
           exit={{ opacity: 0 }}
           className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4 bg-slate-950/95 backdrop-blur-md"
         >
           <motion.div
             initial={{ scale: 0.9, opacity: 0, y: 20 }}
             animate={{ scale: 1, opacity: 1, y: 0 }}
             exit={{ scale: 0.9, opacity: 0, y: 20 }}
             className="bg-slate-900 border-[5px] border-[#0ea5e9] shadow-[0_15px_0_#0284c7] rounded-3xl p-6 w-full max-w-4xl relative font-sans overflow-hidden"
           >
             <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-sky-900/40 via-transparent to-transparent pointer-events-none"></div>
             <button onClick={closeMinigame} className="absolute top-4 right-4 text-slate-500 hover:text-white bg-slate-800 border-2 border-slate-700 hover:bg-red-500 hover:border-red-600 shadow-[0_4px_0_#000] active:translate-y-1 active:shadow-none p-2 rounded-full z-20 transition-all">
                <X className="w-6 h-6"/>
             </button>

             {minigameScreen === 'select' && (
               <div className="text-center py-8 relative z-10">
                 <Gem className="w-16 h-16 text-[#38bdf8] mx-auto mb-4 drop-shadow-[0_0_15px_rgba(56,189,248,0.5)] animate-bounce" />
                 <h2 className="text-4xl font-black text-white uppercase drop-shadow-[0_4px_0_#000] mb-2 tracking-widest text-stroke-2">Арена Алмазов</h2>
                 <div className="bg-slate-900 border-4 border-[#38bdf8] shadow-[inset_0_2px_0_rgba(255,255,255,0.1)] rounded-2xl p-4 max-w-md mx-auto mb-8 relative">
                   <p className="text-sky-300 font-bold leading-relaxed text-sm">Управляйте героем, чтобы отбиваться от врагов. За каждого сбитого врага вы получаете <b className="text-[#38bdf8] drop-shadow-sm">1 алмаз</b>!</p>
                 </div>
                 <h3 className="text-xl font-black text-white mb-4 uppercase drop-shadow-[0_2px_0_#000]">Выберите героя:</h3>
                 <div className="flex flex-wrap justify-center gap-3 mb-8">
                   {heroesData.map(h => (
                     <button 
                       key={h.name}
                       onClick={() => setMinigameHero(h.name)}
                       className={`relative p-2 rounded-xl border-[4px] transition-all overflow-hidden ${minigameHero === h.name ? 'border-[#38bdf8] bg-sky-900 shadow-[0_6px_0_#0284c7] scale-110 z-10' : 'border-slate-800 bg-slate-900 shadow-[0_4px_0_#000] opacity-80 hover:opacity-100 hover:-translate-y-1'}`}
                     >
                       {minigameHero === h.name && <div className="absolute inset-x-0 top-0 h-1/2 bg-white/10"></div>}
                       <img src={getHeroAvatar(h.name)} alt={h.name} className={`w-16 h-16 transition-all ${minigameHero === h.name ? 'drop-shadow-[0_6px_0_rgba(0,0,0,0.5)]' : 'drop-shadow-none grayscale-[0.3]'}`} crossOrigin="anonymous"/>
                     </button>
                   ))}
                 </div>
                 <button onClick={() => setMinigameScreen('playing')} className="bg-emerald-500 hover:bg-emerald-400 text-white font-black py-4 px-12 rounded-2xl text-2xl shadow-[0_8px_0_#064e3b] border-[4px] border-black active:shadow-[0_0px_0_#064e3b] active:translate-y-[8px] transition-all uppercase tracking-widest text-stroke-1 animate-pulse">
                   ИГРАТЬ
                 </button>
               </div>
             )}

             {minigameScreen === 'playing' && (
               <div className="py-2 flex justify-center">
                 <BattleRoyaleMinigame heroName={minigameHero} onGameEnd={handleMinigameEnd} heroesData={heroesData} />
               </div>
             )}

             {minigameScreen === 'result' && minigameResult && (
                <div className="text-center py-12 relative z-10">
                   <div className="text-7xl lg:text-8xl mb-4 font-black text-stroke-2 drop-shadow-[0_6px_0_#000]">
                     {minigameResult.placement} <span className="text-4xl text-slate-300 align-top tracking-widest text-stroke-1">МЕСТО</span>
                   </div>
                   <h2 className={`text-3xl lg:text-4xl uppercase font-black tracking-widest drop-shadow-[0_4px_0_#000] mb-8 text-stroke-1 ${minigameResult.placement <= 3 ? 'text-[#34d399]' : 'text-[#f87171]'}`}>
                     {minigameResult.rewardDesc}
                   </h2>
                   <button onClick={() => {
                        const first = minigameResult.isFirst;
                        const boxToOpen = minigameResult.boxToOpen;
                        closeMinigame();
                        if (first && boxToOpen) {
                           setTimeout(() => {
                              openBox(boxToOpen, true); 
                           }, 500);
                        }
                     }} className="bg-blue-500 hover:bg-blue-400 text-white font-black py-4 px-12 rounded-2xl text-xl shadow-[0_6px_0_theme(colors.blue.900)] active:shadow-none active:translate-y-1 transition-all uppercase w-full">
                     {minigameResult.isFirst ? 'ОТКРЫТЬ ЯЩИК' : 'ЗАБРАТЬ'}
                   </button>
                </div>
             )}
           </motion.div>
         </motion.div>
        )}
      </AnimatePresence>

      {/* Power Pass Modal */}
      <AnimatePresence>
        {showPass && (
           <motion.div
           initial={{ opacity: 0 }}
           animate={{ opacity: 1 }}
           exit={{ opacity: 0 }}
           className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-md"
         >
           <motion.div
             initial={{ scale: 0.9, opacity: 0, y: 20 }}
             animate={{ scale: 1, opacity: 1, y: 0 }}
             exit={{ scale: 0.9, opacity: 0, y: 20 }}
             className="bg-slate-900 border-4 border-fuchsia-600 shadow-[0_15px_0_#701a75] rounded-3xl p-6 w-full max-w-4xl relative font-sans flex flex-col h-[80vh] min-h-[600px] overflow-hidden"
           >
             <button onClick={() => setShowPass(false)} className="absolute top-4 right-4 text-slate-500 hover:text-white bg-slate-800 p-2 rounded-full z-20">
                <X className="w-6 h-6"/>
             </button>

             <div className="flex items-center gap-4 mb-6">
                {passTab === 'best' ? (
                   <>
                      <Trophy className="w-10 h-10 text-amber-500 fill-amber-500" />
                      <h2 className="text-[28px] md:text-3xl font-black text-amber-500 uppercase drop-shadow-[0_2px_2px_#000]">Лучший Пасс</h2>
                      <div className="ml-auto mr-4 md:mr-12 bg-black/50 px-4 py-2 rounded-full border-2 border-amber-900">
                         <span className="font-bold text-amber-400">{userData.bestPoints} Лучших Очков</span>
                      </div>
                   </>
                ) : (
                   <>
                      <Target className="w-10 h-10 text-fuchsia-400" />
                      <h2 className="text-[28px] md:text-3xl font-black text-white uppercase drop-shadow-[0_2px_2px_#000]">Силовой Пасс</h2>
                      <div className="ml-auto mr-4 md:mr-12 bg-black/50 px-4 py-2 rounded-full border-2 border-fuchsia-900">
                         <span className="font-bold text-fuchsia-400">{userData.passXp} XP</span>
                      </div>
                   </>
                )}
             </div>

             <div className="flex gap-4 mb-6 border-b-2 border-slate-800 pb-4 overflow-x-auto custom-scrollbar">
                {hasPowerPass && (
                <>
                <button 
                  onClick={() => setPassTab('quests')} 
                  className={`px-4 md:px-6 py-2 md:py-3 rounded-xl font-bold uppercase transition-all whitespace-nowrap ${passTab === 'quests' ? 'bg-fuchsia-600 text-white shadow-[0_4px_0_#4a044e]' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
                >
                  Задания
                </button>
                <button 
                  onClick={() => setPassTab('track')} 
                  className={`px-4 md:px-6 py-2 md:py-3 rounded-xl font-bold uppercase transition-all whitespace-nowrap ${passTab === 'track' ? 'bg-fuchsia-600 text-white shadow-[0_4px_0_#4a044e]' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
                >
                  Дорожка Наград
                </button>
                </>
                )}
                <button 
                  onClick={() => setPassTab('best')} 
                  className={`px-4 md:px-6 py-2 md:py-3 rounded-xl font-bold uppercase transition-all whitespace-nowrap ${passTab === 'best' ? 'bg-amber-500 text-amber-950 shadow-[0_4px_0_#78350f]' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
                >
                  Топ Сезона
                </button>
             </div>

             <div className="flex-1 overflow-y-auto pr-2 pb-8 custom-scrollbar">
                {passTab === 'quests' && (
                   <div className="space-y-4">
                      {userData.quests.map(q => (
                         <div key={q.id} className="bg-slate-800 border-2 border-slate-700 p-4 justify-between rounded-2xl flex items-center shadow-lg relative overflow-hidden">
                            <div className="relative z-10 flex-1">
                               <h3 className="text-xl font-bold text-white mb-2">{q.desc}</h3>
                               <div className="w-full bg-slate-900 h-4 rounded-full overflow-hidden border border-slate-700">
                                  <div className="bg-emerald-500 h-full transition-all duration-500" style={{ width: `${(q.current / q.target) * 100}%` }} />
                               </div>
                               <p className="text-xs text-slate-400 mt-1 font-bold">{q.current} / {q.target}</p>
                            </div>
                            <div className="ml-6 flex flex-col gap-2 items-center z-10">
                               <div className="bg-fuchsia-950 px-4 py-1 rounded-full border border-fuchsia-800 text-fuchsia-300 font-bold text-sm">+{q.xp} XP</div>
                               <button 
                                 onClick={() => claimQuest(q.id, q.xp)}
                                 disabled={!q.completed || q.claimed}
                                 className={`px-6 py-3 rounded-xl font-bold uppercase transition-colors shadow-[0_4px_0_rgba(0,0,0,0.5)] ${q.completed && !q.claimed ? 'bg-emerald-500 hover:bg-emerald-400 text-white !shadow-[0_4px_0_#064e3b]' : 'bg-slate-700 text-slate-500 cursor-not-allowed hidden'}`}
                               >
                                 Забрать
                               </button>
                            </div>
                            {q.completed && <div className="absolute inset-0 bg-emerald-900/10 z-0 pointer-events-none" />}
                         </div>
                      ))}
                      <div className="mt-8 text-center text-slate-500 text-sm font-bold">Выполняйте задания, чтобы продвигаться по Силовому Пассу! Новые задания появляются сразу после выполнения.</div>
                   </div>
                )}

                {passTab === 'track' && (
                   <div className="relative mt-12 mb-20 px-8">
                       <div className="absolute left-[39px] top-0 bottom-0 w-2 bg-slate-800 rounded-full" />
                       <div className="absolute left-[39px] top-0 w-2 bg-fuchsia-500 rounded-full transition-all duration-1000" style={{ height: `${Math.min(100, (userData.passXp / PASS_TIERS[PASS_TIERS.length-1].xp) * 100)}%` }} />

                       <div className="space-y-16">
                         {PASS_TIERS.map((tier, idx) => {
                            const isUnlocked = userData.passXp >= tier.xp;
                            const isClaimed = userData.claimedTiers?.includes(tier.id);
                            
                            return (
                               <div key={tier.id} className={`relative pl-24 transition-all ${isUnlocked ? 'opacity-100' : 'opacity-50'}`}>
                                  {/* Milestone marker */}
                                  <div className="absolute left-[20px] top-1/2 -translate-y-1/2 flex items-center justify-center">
                                     <div className={`w-12 h-12 rounded-full border-4 flex items-center justify-center font-black text-lg bg-slate-900 ${isUnlocked ? 'border-fuchsia-500 text-fuchsia-400' : 'border-slate-700 text-slate-600'}`}>
                                        {idx + 1}
                                     </div>
                                  </div>
                                  <div className="absolute -left-4 top-1/2 -translate-y-1/2 w-16 text-right font-black text-fuchsia-400 text-xs">{tier.xp} XP</div>
                                  
                                  {/* Reward Card */}
                                  <div className={`p-4 rounded-2xl border-4 shadow-xl flex items-center gap-6 ${isUnlocked ? 'bg-slate-800 border-fuchsia-500' : 'bg-slate-900 border-slate-700'}`}>
                                     <div className="w-20 h-20 rounded-xl bg-black/40 flex items-center justify-center border-2 border-white/10 shrink-0 relative overflow-hidden">
                                        {tier.reward.type === 'coins' && <Coins className="w-10 h-10 text-yellow-400 drop-shadow-md" />}
                                        {tier.reward.type === 'power' && <Zap className="w-10 h-10 text-pink-400 drop-shadow-md" />}
                                        {tier.reward.type === 'diamonds' && <Gem className="w-10 h-10 text-cyan-400 drop-shadow-md" />}
                                        {tier.reward.type === 'hero' && <img src={getHeroAvatar(tier.reward.name!)} alt={tier.reward.name} className="w-16 h-16 object-contain" crossOrigin="anonymous"/>}
                                        {tier.reward.isEpic && <div className="absolute inset-0 bg-yellow-500/20 animate-pulse pointer-events-none" />}
                                     </div>
                                     <div className="flex-1">
                                        <h4 className={`text-2xl font-black uppercase tracking-wide ${tier.reward.isEpic ? 'text-yellow-400 drop-shadow-[0_0_10px_rgba(250,204,21,0.5)]' : 'text-white'}`}>{tier.name}</h4>
                                        <p className="text-slate-400 mt-1">Достигните {tier.xp} XP для разблокировки</p>
                                     </div>
                                     
                                     {isClaimed ? (
                                        <div className="px-6 py-3 font-black text-slate-500 flex items-center gap-2"><CheckCircle2/>Получено</div>
                                     ) : (
                                        <button 
                                          disabled={!isUnlocked}
                                          onClick={() => {
                                             setUserData(prev => {
                                               const nextClaimed = [...(prev.claimedTiers || []), tier.id];
                                               let newCoins = prev.coins;
                                               let newPower = prev.powerPoints;
                                               let newDiamonds = prev.diamonds;
                                               if (tier.reward.type === 'coins') newCoins += tier.reward.amount!;
                                               if (tier.reward.type === 'power') newPower += tier.reward.amount!;
                                               if (tier.reward.type === 'diamonds') newDiamonds += tier.reward.amount!;
                                               
                                               if (tier.reward.type === 'hero') {
                                                  const hasHero = heroesData.find(h => h.name === tier.reward.name);
                                                  if (!hasHero) {
                                                     setHeroesData(h => [...h, { name: tier.reward.name!, level: 1 }]);
                                                  } else {
                                                     // If duplicate epic, give 1000 coins
                                                     newCoins += 1000;
                                                     alert("У вас уже есть этот герой! Получена компенсация 1000 Монет.");
                                                  }
                                               }
                                               confetti({particleCount: 100, spread: 70});
                                               return { ...prev, claimedTiers: nextClaimed, coins: newCoins, powerPoints: newPower, diamonds: newDiamonds };
                                             });
                                          }}
                                          className={`px-8 py-4 rounded-xl font-black uppercase text-xl transition-all shadow-[0_6px_0_rgba(0,0,0,0.5)] active:translate-y-2 active:shadow-none ${isUnlocked ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white shadow-[0_6px_0_#4a044e]' : 'bg-slate-700 text-slate-500 cursor-not-allowed'}`}
                                        >
                                          ЗАБРАТЬ
                                        </button>
                                     )}
                                  </div>
                               </div>
                            )
                         })}
                       </div>
                   </div>
                )}
                
                {passTab === 'best' && (
                   <div className="relative mt-12 mb-20 px-8">
                       <div className="absolute left-[39px] top-0 bottom-0 w-2 bg-slate-800 rounded-full" />
                       <div className="absolute left-[39px] top-0 w-2 bg-amber-500 rounded-full transition-all duration-1000 shadow-[0_0_10px_#f59e0b]" style={{ height: `${Math.min(100, (userData.bestPoints / BEST_PASS_TIERS[BEST_PASS_TIERS.length-1].req) * 100)}%` }} />

                       <div className="space-y-16">
                         {BEST_PASS_TIERS.map((tier, idx) => {
                            const isUnlocked = userData.bestPoints >= tier.req;
                            const isClaimed = userData.claimedBestTiers?.includes(tier.id);
                            
                            return (
                               <div key={tier.id} className={`relative pl-24 transition-all ${isUnlocked ? 'opacity-100' : 'opacity-50'}`}>
                                  {/* Milestone marker */}
                                  <div className="absolute left-[20px] top-1/2 -translate-y-1/2 flex items-center justify-center">
                                     <div className={`w-12 h-12 rounded-full border-4 flex items-center justify-center font-black text-lg bg-slate-900 ${isUnlocked ? 'border-amber-500 text-amber-400' : 'border-slate-700 text-slate-600'}`}>
                                        {idx + 1}
                                     </div>
                                  </div>
                                  <div className="absolute -left-12 top-1/2 -translate-y-1/2 w-24 text-right font-black text-amber-500 text-xs flex flex-col items-end gap-1">
                                    <span>{tier.req} ОЧКОВ</span>
                                    <Trophy className="w-4 h-4 text-amber-500" />
                                  </div>
                                  
                                  {/* Reward Card */}
                                  <div className={`p-4 rounded-2xl border-4 shadow-xl flex items-center gap-6 ${isUnlocked ? 'bg-slate-800 border-amber-500' : 'bg-slate-900 border-slate-700'}`}>
                                     <div className="w-20 h-20 rounded-xl bg-black/40 flex items-center justify-center border-2 border-white/10 shrink-0 relative overflow-hidden">
                                        {tier.reward.type === 'coins' && <Coins className="w-10 h-10 text-yellow-400 drop-shadow-md" />}
                                        {tier.reward.type === 'power' && <Zap className="w-10 h-10 text-pink-400 drop-shadow-md" />}
                                        {tier.reward.type === 'diamonds' && <Gem className="w-10 h-10 text-cyan-400 drop-shadow-md" />}
                                        {tier.reward.type === 'storm_box' && <PackageOpen className="w-12 h-12 text-violet-500 drop-shadow-[0_0_15px_#8b5cf6]" />}
                                        {tier.isEpic && <div className="absolute inset-0 bg-violet-500/20 animate-pulse pointer-events-none" />}
                                     </div>
                                     <div className="flex-1">
                                        <h4 className={`text-2xl font-black uppercase tracking-wide ${tier.isEpic ? 'text-violet-400 drop-shadow-[0_0_10px_rgba(139,92,246,0.5)]' : 'text-amber-500'}`}>{tier.name}</h4>
                                        <p className="text-slate-400 mt-1">Достигните {tier.req} Лучших Очков (Топ 1)</p>
                                     </div>
                                     
                                     {isClaimed ? (
                                        <div className="px-6 py-3 font-black text-slate-500 flex items-center gap-2"><CheckCircle2/>Получено</div>
                                     ) : (
                                        <button 
                                          disabled={!isUnlocked}
                                          onClick={() => {
                                             setUserData(prev => {
                                               const nextClaimed = [...(prev.claimedBestTiers || []), tier.id];
                                               let newCoins = prev.coins;
                                               let newPower = prev.powerPoints;
                                               let newDiamonds = prev.diamonds;
                                               if (tier.reward.type === 'coins') newCoins += tier.reward.amount!;
                                               if (tier.reward.type === 'power') newPower += tier.reward.amount!;
                                               if (tier.reward.type === 'diamonds') newDiamonds += tier.reward.amount!;
                                               
                                               if (tier.reward.type === 'storm_box') {
                                                  // Close modal and open storm box
                                                  setTimeout(() => {
                                                     setShowPass(false);
                                                     openBox('storm', true);
                                                  }, 500);
                                               } else {
                                                  confetti({particleCount: 100, spread: 70});
                                               }
                                               return { ...prev, claimedBestTiers: nextClaimed, coins: newCoins, powerPoints: newPower, diamonds: newDiamonds };
                                             });
                                          }}
                                          className={`px-8 py-4 rounded-xl font-black uppercase text-xl transition-all shadow-[0_6px_0_rgba(0,0,0,0.5)] active:translate-y-2 active:shadow-none ${isUnlocked ? 'bg-amber-500 hover:bg-amber-400 text-amber-950 shadow-[0_6px_0_#78350f]' : 'bg-slate-700 text-slate-500 cursor-not-allowed'}`}
                                        >
                                          ЗАБРАТЬ
                                        </button>
                                     )}
                                  </div>
                               </div>
                            )
                         })}
                       </div>
                   </div>
                )}
             </div>
           </motion.div>
         </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
