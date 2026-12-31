import {subsolar} from './sun.js';

const PI=Math.PI, radians=PI/180, width=2048, height=1024, mask=width-1;
const clamp=x=>x<0?0:x>1?1:x;
function sheet(w,h){
  const el=document.createElement('canvas');
  el.width=w;el.height=h;
  return el.getContext('2d',{willReadFrequently:true});
}
async function texture(file){
  const img=new Image();
  img.src=file;
  await img.decode();
  const g=sheet(width,height);
  g.drawImage(img,0,0,width,height);
  return g.getImageData(0,0,width,height).data;
}

// Bake a geographically fixed twilight band, then sample it from any camera angle.
function grade(land,day,night,now){
  const g=sheet(width,height), surface=g.createImageData(width,height), data=surface.data;
  g.setTransform(width/360,0,0,-width/360,width/2,height/2);
  g.fillStyle='#f00';g.fill(land,'evenodd');
  g.lineWidth=.22;g.strokeStyle='#0f0';g.stroke(land);
  const map=g.getImageData(0,0,width,height).data;
  const sun=subsolar(now),sin=Math.sin(sun.lat*radians),cos=Math.cos(sun.lat*radians);
  const terms=Float32Array.from({length:width},(_,i)=>cos*Math.cos(i*2*PI/width-PI-sun.lon*radians));
  for(let j=0;j<height;j++){
    const lat=(.5-j/height)*PI,a=sin*Math.sin(lat),b=Math.cos(lat);
    for(let i=0;i<width;i++){
      const k=(j*width+i)*4,d=a+b*terms[i];
      const dayMix=clamp(.48+d*4.1),lit=dayMix*(.53+.47*d);
      const coast=map[k+1]/255, soil=map[k]/255;
      const terrain=day?(day[k]*.42+day[k+1]*.58):soil*92;
      const luma=night?Math.max(0,night[k]-.43*night[k+2]-6):0;
      const light=Math.min(255,Math.pow(luma,1.07)*1.6)*(1-.58*dayMix);
      const ridge=Math.max(0,terrain-38)*(.18+.82*lit);
      const landBlue=soil*(.73+lit*.62);
      const marine=lit*(1-soil);
      data[k]=3+marine*5+ridge*.34+light*1.45+coast*15;
      data[k+1]=12+marine*31+ridge*.74+light*.96+landBlue*29+coast*61;
      data[k+2]=36+marine*64+ridge*.92+light*.49+landBlue*66+coast*86;
      data[k+3]=255;
    }
  }
  g.resetTransform();g.putImageData(surface,0,0);
  // Meridians and parallels must rotate with the ground.
  for(let v=0;v<360;v+=15){
    const x=v/360*width;
    g.fillStyle='rgba(138,214,255,.17)';
    g.fillRect(x,0,1,height);
    if(v<180)g.fillRect(0,x,width,1);
  }
  return g.getImageData(0,0,width,height).data;
}

// Inverse orthographic projection. Reuse the latitude and longitude lookup table
// during a spin. Interpolating between texels avoids strobing at slow speeds.
export function planet(path,updated){
  const g=sheet(1,1);
  let source,day,night,stamp=0,side,model,latitude,longitude,image;
  Promise.allSettled([texture('/earth-day.jpg'),texture('/earth-night.jpg')]).then(pair=>{
    day=pair[0].value;night=pair[1].value;
    stamp=Date.now();source=grade(path,day,night,stamp);updated();
  });
  function project(n,tilt){
    side=n;latitude=tilt;g.canvas.width=n;g.canvas.height=n;
    if(!model||model.length!==n*n)model=new Float32Array(n*n);
    const sin=Math.sin(tilt),cos=Math.cos(tilt);
    image=g.createImageData(n,n);
    for(let j=0;j<n;j++){
      const y=1-(j+.5)*2/n;
      for(let i=0;i<n;i++){
        const x=(i+.5)*2/n-1,zz=1-x*x-y*y,p=j*n+i;
        if(zz<=0){model[p]=-1;continue}
        const z=Math.sqrt(zz),u=Math.atan2(x,z*cos-y*sin);
        const row=Math.floor(height*(.5-Math.asin(y*cos+z*sin)/PI));
        model[p]=Math.min(row,height-1)*width+(u/(2*PI)+.5)*width;
        image.data[p*4+3]=255;
      }
    }
    longitude=undefined;
  }
  function raster(lon){
    const shift=lon*width/360, dst=image.data;
    for(let i=0;i<model.length;i++){
      const v=model[i];if(v<0)continue;
      const base=(v|0)&~mask,x=(v-base)+shift,j=Math.floor(x),t=x-j;
      const l=(base+(j&mask))*4,r=(base+((j+1)&mask))*4,k=i*4;
      dst[k]=source[l]+t*(source[r]-source[l]);
      dst[k+1]=source[l+1]+t*(source[r+1]-source[l+1]);
      dst[k+2]=source[l+2]+t*(source[r+2]-source[l+2]);
    }
    longitude=lon;g.putImageData(image,0,0);
  }
  return function draw(ctx,x,y,r,lon,tilt,size,observedAt=null){
    if(!source)return false;
    const instant=observedAt??Date.now();
    if(observedAt!==null?instant!==stamp:Math.abs(instant-stamp)>=120000){
      stamp=instant;source=grade(path,day,night,stamp);longitude=undefined;
    }
    if(side!==size||latitude!==tilt)project(size,tilt);
    if(longitude==null||Math.abs(longitude-lon)>.012)raster(lon);
    ctx.drawImage(g.canvas,x-r,y-r,r*2,r*2);
    return true;
  };
}
