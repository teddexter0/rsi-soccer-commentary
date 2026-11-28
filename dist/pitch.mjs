const home = [[65,192],[160,76],[158,170],[158,265],[172,321],[292,111],[290,191],[286,276],[407,66],[422,190],[412,325]];
const away = home.map(([x,y]) => [760-x,385-y]);
const colours = {H:'#daff71',A:'#ffa88c'};

export function drawPitch(canvas, event) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const {width,height} = canvas;
  ctx.clearRect(0,0,width,height);
  ctx.fillStyle = '#1a2b1b';
  ctx.fillRect(0,0,width,height);
  const x = 25;
  const y = 22;
  const w = 710;
  const h = 341;
  for (let strip = 0; strip < 12; strip++) {
    ctx.fillStyle = strip % 2 ? '#294a2b' : '#254227';
    ctx.fillRect(x+strip*w/12,y,w/12,h);
  }
  ctx.strokeStyle = '#829e73';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x,y,w,h);
  ctx.strokeRect(x,96,104,193);
  ctx.strokeRect(x,148,43,89);
  ctx.strokeRect(x-12,171,12,43);
  ctx.strokeRect(x+w-104,96,104,193);
  ctx.strokeRect(x+w-43,148,43,89);
  ctx.strokeRect(x+w,171,12,43);
  ctx.beginPath();
  ctx.moveTo(380,y);
  ctx.lineTo(380,y+h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(380,192.5,49,0,Math.PI*2);
  ctx.stroke();
  for (const spot of [102,380,658]) {
    ctx.fillStyle = '#a4bc96';
    ctx.fillRect(spot-1,191,3,3);
  }

  const side = event?.side || 'H';
  const type = event?.type || 'kickoff';
  const targetX = ({kickoff:380,build:322,wide:547,turnover:434,save:691,miss:713,goal:721,half:380,full:380})[type];
  const targetY = type === 'miss' ? 140 : event?.lane === 'left' && type === 'wide' ? 65 : event?.lane === 'right' && type === 'wide' ? 321 : 192;
  const tx = side === 'H' ? targetX : 760-targetX;
  const ty = side === 'H' ? targetY : 385-targetY;
  const hasPath = event && !['kickoff','half','full'].includes(type);
  const startX = side === 'H' ? tx-100 : tx+100;
  const startY = type === 'wide' ? 192 : ty + (side === 'H' ? 34 : -34);
  if (hasPath) {
    ctx.save();
    ctx.strokeStyle = colours[side];
    ctx.lineWidth = 2.25;
    ctx.setLineDash([6,6]);
    ctx.beginPath();
    ctx.moveTo(startX,startY);
    ctx.quadraticCurveTo((tx+startX)/2,startY,tx,ty);
    ctx.stroke();
    ctx.restore();
  }
  for (const [team, positions] of [['H',home],['A',away]]) {
    positions.forEach(([px,py],i) => {
      if (hasPath && team === side && i === 9) return;
      const shift = hasPath && i > 4 ? (tx-380)*.14 : 0;
      marker(ctx,px+shift,py,colours[team],5);
    });
  }
  if (hasPath) marker(ctx,startX,startY,colours[side],8);
  marker(ctx,tx,ty,'#f5f8e9',hasPath ? 6 : 5);
}

function marker(ctx,x,y,colour,radius) {
  ctx.beginPath();
  ctx.arc(x,y,radius,0,Math.PI*2);
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.strokeStyle = '#1c3020';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
