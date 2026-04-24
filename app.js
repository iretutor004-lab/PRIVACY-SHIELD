/* Privacy Shield Builder - Game Logic */
(function(){
const $ = id => document.getElementById(id);
let currentLevel = 0, score = 0, shieldPower = 0, totalRisks = 0, foundRisks = 0, fixedCorrect = 0, missed = 0;

// Background canvas
function initBG(){
  const c = $('bg-canvas'), ctx = c.getContext('2d');
  let w, h, particles = [];
  function resize(){ w = c.width = innerWidth; h = c.height = innerHeight; }
  resize(); window.addEventListener('resize', resize);
  for(let i=0;i<60;i++) particles.push({x:Math.random()*w,y:Math.random()*h,r:Math.random()*2+1,dx:(Math.random()-.5)*.5,dy:(Math.random()-.5)*.5,a:Math.random()*.5+.2});
  function draw(){
    ctx.clearRect(0,0,w,h);
    particles.forEach(p=>{
      ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fillStyle=`rgba(34,232,255,${p.a})`;ctx.fill();
      p.x+=p.dx;p.y+=p.dy;
      if(p.x<0||p.x>w)p.dx*=-1;
      if(p.y<0||p.y>h)p.dy*=-1;
    });
    requestAnimationFrame(draw);
  }
  draw();
}

function switchScreen(from, to){
  if(from) from.classList.remove('active');
  to.classList.add('active');
}

function showScorePopup(val){
  const p = $('score-popup');
  p.textContent = (val>0?'+':'')+val;
  p.className = 'score-popup '+(val>0?'positive':'negative');
  void p.offsetWidth;
  p.classList.add('show');
  setTimeout(()=>p.classList.remove('show'),1500);
}

function updateHUD(){
  $('score-display').textContent = score;
  $('level-display').textContent = `${currentLevel+1} / ${LEVELS.length}`;
  const pct = totalRisks>0 ? Math.round((shieldPower/totalRisks)*100) : 0;
  $('shield-bar').style.width = pct+'%';
  $('shield-percent').textContent = pct+'%';
  $('found-display').textContent = `${foundRisks}/${totalRisks}`;
  // Shield visual
  const sv = $('shield-visual');
  sv.className = 'shield-visual';
  const lvl = pct>=90?4:pct>=60?3:pct>=30?2:pct>0?1:0;
  if(lvl>0) sv.classList.add('level-'+lvl);
  $('shield-level-text').textContent = 'เกราะ: ระดับ '+lvl;
}

function countRisks(level){
  let c=0;
  level.sections.forEach(s=>{
    if(s.rows) s.rows.forEach(r=>{if(r.risky)c++;});
    if(s.posts) s.posts.forEach(p=>{if(p.risky)c++;});
  });
  return c;
}

function buildSimScreen(level){
  const screen = $('sim-screen');
  screen.innerHTML = '';
  level.sections.forEach(section=>{
    const card = document.createElement('div');
    card.className = 'sim-card';
    let html = `<div class="sim-section-title">${section.title}</div>`;
    if(section.type === 'posts' && section.posts){
      section.posts.forEach((post,i)=>{
        const rid = `post-${section.title}-${i}`;
        html += `<div class="sim-post sim-row${post.risky?' risky':''}" data-rid="${rid}" id="${rid}">`;
        html += `<div class="sim-post-text">${post.text}</div>`;
        html += `<div class="sim-post-meta">`;
        if(post.meta) post.meta.forEach(m=>html+=`<span>${m}</span>`);
        if(post.location) html+=`<span class="sim-post-location">${post.location}</span>`;
        html += `</div></div>`;
        if(post.risky){
          const el = card; // we'll attach after innerHTML
          setTimeout(()=>{
            const rowEl = document.getElementById(rid);
            if(rowEl) rowEl.addEventListener('click',()=>onRiskClick(rowEl, post));
          },50);
        }
      });
    }
    if(section.rows){
      section.rows.forEach((row,i)=>{
        const rid = `row-${section.title}-${i}`;
        html += `<div class="sim-row${row.risky?' risky':''}" data-rid="${rid}" id="${rid}" style="position:relative">`;
        html += `<div class="sim-row-left"><span class="sim-row-icon">${row.icon}</span><span class="sim-row-label">${row.label}</span></div>`;
        if(row.toggle){
          html += `<div class="sim-toggle ${row.toggle.state}"></div>`;
        } else {
          const cls = row.risky?'danger':'';
          html += `<span class="sim-row-value ${cls}">${row.value}</span>`;
        }
        html += `</div>`;
        if(row.risky){
          setTimeout(()=>{
            const rowEl = document.getElementById(rid);
            if(rowEl) rowEl.addEventListener('click',()=>onRiskClick(rowEl, row));
          },50);
        } else {
          setTimeout(()=>{
            const rowEl = document.getElementById(rid);
            if(rowEl) rowEl.addEventListener('click',()=>onSafeClick(rowEl));
          },50);
        }
      });
    }
    card.innerHTML = html;
    screen.appendChild(card);
  });
}

function onSafeClick(el){
  if(el.classList.contains('found')) return;
  el.classList.add('wrong-click');
  score = Math.max(0, score-5);
  showScorePopup(-5);
  updateHUD();
  setTimeout(()=>el.classList.remove('wrong-click'),500);
}

function onRiskClick(el, data){
  if(el.classList.contains('found')) return;
  el.classList.add('found');
  foundRisks++;
  score += 10;
  showScorePopup(+10);
  updateHUD();
  showFixModal(data, el);
}

function showFixModal(data, el){
  const modal = $('fix-modal');
  $('fix-risk-icon').textContent = '⚠️';
  $('fix-title').textContent = data.riskTitle || 'พบจุดเสี่ยง!';
  $('fix-description').textContent = data.riskDesc || '';
  const optsDiv = $('fix-options');
  optsDiv.innerHTML = '';
  // Shuffle options
  const shuffled = [...data.options].sort(()=>Math.random()-.5);
  shuffled.forEach(opt=>{
    const btn = document.createElement('div');
    btn.className = 'fix-option';
    btn.textContent = opt.text;
    btn.addEventListener('click',()=>{
      if(btn.classList.contains('correct')||btn.classList.contains('wrong')) return;
      // Disable all options
      optsDiv.querySelectorAll('.fix-option').forEach(b=>{
        b.style.pointerEvents='none';
      });
      // Only mark the selected button
      if(opt.correct){
        btn.classList.add('correct');
      } else {
        btn.classList.add('wrong');
      }
      if(opt.correct){
        shieldPower++;
        fixedCorrect++;
        score += 15;
        showScorePopup(+15);
      } else {
        score = Math.max(0,score-5);
        showScorePopup(-5);
      }
      updateHUD();
      setTimeout(()=>{
        modal.classList.remove('show');
        checkLevelComplete();
      },1200);
    });
    optsDiv.appendChild(btn);
  });
  modal.classList.add('show');
}

function checkLevelComplete(){
  const level = LEVELS[currentLevel];
  const levelRisks = countRisks(level);
  // Count found risks in current sim
  const foundInLevel = document.querySelectorAll('.sim-row.found').length;
  if(foundInLevel >= levelRisks){
    showLevelResult();
  }
}

function showLevelResult(){
  const level = LEVELS[currentLevel];
  const overlay = $('result-overlay');
  const content = $('result-content');
  content.className = 'result-content success';
  $('result-icon').textContent = '🛡️';
  $('result-title').textContent = 'ด่านผ่าน!';
  $('result-desc').textContent = `คุณค้นพบจุดเสี่ยงทั้งหมดใน${level.title}แล้ว!`;
  const pct = totalRisks>0?Math.round((shieldPower/totalRisks)*100):0;
  $('result-stats').innerHTML = `
    <div class="result-stat"><span class="result-stat-val">${countRisks(level)}</span><span class="result-stat-lbl">จุดเสี่ยงพบ</span></div>
    <div class="result-stat"><span class="result-stat-val">${pct}%</span><span class="result-stat-lbl">เกราะ</span></div>
    <div class="result-stat"><span class="result-stat-val">${score}</span><span class="result-stat-lbl">คะแนน</span></div>`;
  $('result-score-popup').textContent = '';
  const isLast = currentLevel >= LEVELS.length-1;
  $('btn-next-level-text').textContent = isLast ? '🏆 ดูผลลัพธ์' : '➡️ ด่านถัดไป';
  overlay.classList.add('active');
}

function startLevel(idx){
  currentLevel = idx;
  const level = LEVELS[idx];
  totalRisks = 0;
  foundRisks = 0;
  // Count all risks across all levels up to now for shield
  let allRisks = 0;
  LEVELS.forEach(l=>allRisks+=countRisks(l));
  totalRisks = allRisks;
  updateHUD();
  $('briefing-title').textContent = level.title;
  $('briefing-scenario').textContent = level.scenario;
  $('level-briefing').style.display = 'flex';
  buildSimScreen(level);
}

function showFinalScreen(){
  switchScreen($('game-screen'), $('final-screen'));
  const pct = totalRisks>0?Math.round((shieldPower/totalRisks)*100):0;
  $('final-score').textContent = score;
  const maxScore = totalRisks*25;
  $('final-max').textContent = '/ '+maxScore;
  setTimeout(()=>{
    $('final-shield-bar').style.width = pct+'%';
  },300);
  $('final-shield-percent').textContent = pct+'%';
  // Stats
  let allRisks=0; LEVELS.forEach(l=>allRisks+=countRisks(l));
  $('stat-found').textContent = allRisks;
  $('stat-fixed').textContent = fixedCorrect;
  $('stat-missed').textContent = allRisks - fixedCorrect;
  // Rank
  let rank, rankText, auraColor;
  if(pct>=90){rank='🏆';rankText='ผู้เชี่ยวชาญด้านความเป็นส่วนตัว!';auraColor='rgba(255,221,51,.4)';}
  else if(pct>=70){rank='🥈';rankText='ผู้ปกป้องที่ดี!';auraColor='rgba(51,255,170,.3)';}
  else if(pct>=50){rank='🥉';rankText='ยังต้องฝึกฝนอีกนิด';auraColor='rgba(34,232,255,.3)';}
  else{rank='📚';rankText='ต้องเรียนรู้เพิ่มเติม';auraColor='rgba(255,68,102,.3)';}
  $('final-title').textContent = rank+' ภารกิจเสร็จสิ้น!';
  $('final-rank-text').textContent = rankText;
  $('final-shield-aura').style.background = `radial-gradient(circle,${auraColor},transparent 70%)`;
}

// Event Listeners
$('btn-start').addEventListener('click',()=>switchScreen($('welcome-screen'),$('tutorial-screen')));
$('btn-play').addEventListener('click',()=>{
  switchScreen($('tutorial-screen'),$('game-screen'));
  score=0;shieldPower=0;fixedCorrect=0;foundRisks=0;
  startLevel(0);
});
$('btn-start-level').addEventListener('click',()=>{
  $('level-briefing').style.display='none';
});
$('btn-next-level').addEventListener('click',()=>{
  $('result-overlay').classList.remove('active');
  if(currentLevel>=LEVELS.length-1){
    showFinalScreen();
  } else {
    startLevel(currentLevel+1);
  }
});
$('btn-retry').addEventListener('click',()=>{
  switchScreen($('final-screen'),$('game-screen'));
  score=0;shieldPower=0;fixedCorrect=0;foundRisks=0;
  startLevel(0);
});
$('btn-exit-game').addEventListener('click',()=>{
  switchScreen($('game-screen'),$('welcome-screen'));
});

initBG();
})();
